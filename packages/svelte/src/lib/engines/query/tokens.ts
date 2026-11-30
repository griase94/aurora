/**
 * The search box's token recognisers: what a typed fragment can mean.
 *
 * A query splits on whitespace into tokens, and every token must match (AND).
 * One token can mean several things at once, and it matches when any of its
 * readings does (OR): `14` is the text "14", the amount 14,00 €, and the
 * sequence number of `AUS-2026-014`. That is what lets a treasurer type
 * whatever fragment they remember and still land on the row.
 *
 * Readings, all de-DE:
 *
 * - text: always, folded with `foldDe`, outer punctuation trimmed.
 * - money: `12,50`, `12.50`, `12,5`, `1.250,00`, `12 €`, `12,-` are cents
 *   (1250, 1250, 1250, 125000, 1200, 1200). `12` means exactly 1200, never
 *   1200 to 1299, so every hit is explicable. A leading sign as the rows
 *   print it (`−12,50`, `-12,50`, `+12,50`) is read past.
 * - id: `14`, `014`, `AUS-14`, `aus14`, `2026-14`, `AUS-2026-014`.
 * - year: `2026` also means "in 2026" (an ID's year or a date's year).
 * - date: `31.10.`, `31.10.2026`, `31.10.26`, `2026-10-31`, `10/2026`,
 *   „Oktober“, `okt.`. Without a year the date lands in the page's scope
 *   year (`ListQueryContext.scopeYear`), never in `new Date()`'s; with no
 *   scope it matches that day or month in any year.
 * - money range: `>50`, `<50`, `ab 50` is not one (two tokens), `50–100`,
 *   `50-100`. A range is NEVER a silent text match: it carries no reading at
 *   all, filters nothing, and the search field offers it as a range chip.
 */

import { foldDe } from "./fold.js";
import type { ListQueryContext } from "./types.js";

/** The longest query the codec keeps. */
export const Q_MAX = 200;

export type Interpretation =
  | { kind: "text"; folded: string }
  | { kind: "money"; cents: number }
  | { kind: "id"; prefix?: string; year?: number; seq?: number }
  | { kind: "year"; year: number }
  | { kind: "date"; von: string; bis: string }
  | { kind: "day-month"; month: number; day: number }
  | { kind: "month"; month: number };

export interface QueryToken {
  /** As typed (after whitespace normalisation). */
  raw: string;
  /** Empty for a range token: it filters nothing until accepted as a chip. */
  interpretations: Interpretation[];
  /** Set when the token reads as a money range (`>50`, `50–100`). */
  range?: { min?: number; max?: number };
}

/**
 * The year bounds of the typed grammar, not a set of Buchungsjahre (those come
 * from the page's scope): a date typed outside 1900 to 2199 is not a date, a
 * bare four-digit number reads as a year only between 1990 and 2099, and a
 * two-digit year is this century's.
 */
const DATE_YEAR_MIN = 1900;
const DATE_YEAR_MAX = 2199;
const TYPED_YEAR_MIN = 1990;
const TYPED_YEAR_MAX = 2099;
const CENTURY = 2000;
/** Any leap year: "29.02." is a valid day and month in some year. */
const LEAP_YEAR = 2024;

function isTypedYear(n: number): boolean {
  return n >= TYPED_YEAR_MIN && n <= TYPED_YEAR_MAX;
}

/** Quotes, brackets and sentence punctuation around a word are not the word. */
const OUTER_PUNCT =
  /^[,;:!?()[\]{}"'„“”‚‘’«»‹›…]+|[,;:!?()[\]{}"'„“”‚‘’«»‹›…]+$/g;

const MAX_SAFE_EUROS_DIGITS = 13;

/**
 * de-DE money text to integer cents, or null. Accepts German decimals and
 * thousands (`1.250,50`), an English decimal point with one or two decimals
 * (`12.50`), a leading or trailing `€`, and `,-` / `,--` for whole euros.
 * Integer string arithmetic only: no float ever touches the amount.
 */
export function parseMoneyToken(input: string): number | null {
  let s = input.trim().replace(/^€\s*/, "").replace(/\s*€$/, "");
  s = s.replace(/,-{1,2}$/, "");
  let euros: string;
  let frac: string;
  let m: RegExpExecArray | null;
  if ((m = /^(\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(s))) {
    euros = m[1]!.replaceAll(".", "");
    frac = m[2] ?? "";
  } else if ((m = /^(\d+)(?:,(\d{1,2}))?$/.exec(s))) {
    euros = m[1]!;
    frac = m[2] ?? "";
  } else if ((m = /^(\d+)\.(\d{1,2})$/.exec(s))) {
    euros = m[1]!;
    frac = m[2]!;
  } else {
    return null;
  }
  euros = euros.replace(/^0+(?=\d)/, "");
  if (euros.length > MAX_SAFE_EUROS_DIGITS) return null;
  return Number(euros) * 100 + Number(frac.padEnd(2, "0"));
}

/** `>50`, `≥50`, `<50`, `50–100`, `50-100` to a cents range, or null. */
export function parseMoneyRange(
  input: string,
): { min?: number; max?: number } | null {
  const s = input.trim();
  let m = /^(>=?|≥)(.+)$/.exec(s);
  if (m) {
    const min = parseMoneyToken(m[2]!);
    return min === null ? null : { min };
  }
  m = /^(<=?|≤)(.+)$/.exec(s);
  if (m) {
    const max = parseMoneyToken(m[2]!);
    return max === null ? null : { max };
  }
  m = /^([^–-]+)[–-]([^–-]+)$/.exec(s);
  if (m) {
    const min = parseMoneyToken(m[1]!);
    const max = parseMoneyToken(m[2]!);
    if (min === null || max === null || min > max) return null;
    return { min, max };
  }
  return null;
}

/** Month names and their common abbreviations, already folded. */
const MONTHS: ReadonlyArray<readonly string[]> = [
  ["januar", "jan", "janner"],
  ["februar", "feb", "febr"],
  ["marz", "mar", "marc"],
  ["april", "apr"],
  ["mai"],
  ["juni", "jun"],
  ["juli", "jul"],
  ["august", "aug"],
  ["september", "sep", "sept"],
  ["oktober", "okt"],
  ["november", "nov"],
  ["dezember", "dez"],
];

const MONTH_BY_NAME: ReadonlyMap<string, number> = new Map(
  MONTHS.flatMap((names, i) => names.map((n) => [n, i + 1] as const)),
);

/** The month a folded word names (`oktober`, `okt`, `okt.`), or null. */
export function monthFromWord(folded: string): number | null {
  return MONTH_BY_NAME.get(folded.replace(/\.$/, "")) ?? null;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function isoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;
}

function daysInMonth(year: number, month: number): number {
  // Day 0 of the next month is the last day of this one; UTC so no zone shifts.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isValidDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || year < DATE_YEAR_MIN || year > DATE_YEAR_MAX) {
    return false;
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) return false;
  return Number.isInteger(day) && day >= 1 && day <= daysInMonth(year, month);
}

/** A day and month valid in some year (29.02. counts). */
function isValidDayMonth(month: number, day: number): boolean {
  return isValidDate(LEAP_YEAR, month, day);
}

function monthRange(year: number, month: number): { von: string; bis: string } {
  return {
    von: isoDate(year, month, 1),
    bis: isoDate(year, month, daysInMonth(year, month)),
  };
}

function fullYear(y: string): number {
  return y.length === 2 ? CENTURY + Number(y) : Number(y);
}

function dateReadings(s: string, ctx: ListQueryContext): Interpretation[] {
  const out: Interpretation[] = [];
  let m: RegExpExecArray | null;
  const dayMonth = (day: number, month: number) => {
    if (!isValidDayMonth(month, day)) return;
    if (ctx.scopeYear !== undefined) {
      if (isValidDate(ctx.scopeYear, month, day)) {
        const iso = isoDate(ctx.scopeYear, month, day);
        out.push({ kind: "date", von: iso, bis: iso });
      }
    } else {
      out.push({ kind: "day-month", month, day });
    }
  };
  const month = (mo: number, year?: number) => {
    if (mo < 1 || mo > 12) return;
    const y = year ?? ctx.scopeYear;
    if (y !== undefined) out.push({ kind: "date", ...monthRange(y, mo) });
    else out.push({ kind: "month", month: mo });
  };

  if ((m = /^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})$/.exec(s))) {
    const [d, mo, y] = [Number(m[1]), Number(m[2]), fullYear(m[3]!)];
    if (isValidDate(y, mo, d)) {
      const iso = isoDate(y, mo, d);
      out.push({ kind: "date", von: iso, bis: iso });
    }
  } else if ((m = /^(\d{1,2})\.(\d{1,2})\.?$/.exec(s))) {
    dayMonth(Number(m[1]), Number(m[2]));
  } else if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (isValidDate(y, mo, d)) {
      const iso = isoDate(y, mo, d);
      out.push({ kind: "date", von: iso, bis: iso });
    }
  } else if ((m = /^(\d{1,2})[./](\d{4})$/.exec(s))) {
    const y = Number(m[2]);
    if (y >= DATE_YEAR_MIN && y <= DATE_YEAR_MAX) month(Number(m[1]), y);
  } else if ((m = /^(\d{4})-(\d{1,2})$/.exec(s))) {
    const y = Number(m[1]);
    if (y >= DATE_YEAR_MIN && y <= DATE_YEAR_MAX) month(Number(m[2]), y);
  } else {
    const mo = monthFromWord(foldDe(s));
    if (mo !== null) month(mo);
  }
  return out;
}

function idReadings(s: string): Interpretation[] {
  let m: RegExpExecArray | null;
  if ((m = /^([a-z]{1,4})[-\s]?(\d{4})[-/](\d{1,6})$/i.exec(s))) {
    return [
      {
        kind: "id",
        prefix: m[1]!.toUpperCase(),
        year: Number(m[2]),
        seq: Number(m[3]),
      },
    ];
  }
  if ((m = /^([a-z]{1,4})-?(\d{1,6})$/i.exec(s))) {
    const prefix = m[1]!.toUpperCase();
    const n = Number(m[2]);
    const out: Interpretation[] = [{ kind: "id", prefix, seq: n }];
    if (m[2]!.length === 4 && isTypedYear(n)) {
      out.push({ kind: "id", prefix, year: n });
    }
    return out;
  }
  if ((m = /^(\d{4})[-/](\d{1,6})$/.exec(s))) {
    return [{ kind: "id", year: Number(m[1]), seq: Number(m[2]) }];
  }
  if (/^\d{1,6}$/.test(s)) {
    return [{ kind: "id", seq: Number(s) }];
  }
  return [];
}

/**
 * Collapse the spaces people put inside one value: `> 50` -> `>50`,
 * `50 - 100` -> `50–100`, and drop a lone `€` (`12 €` is one amount).
 */
function normaliseSpacing(q: string): string {
  return q
    .replace(/([<>≤≥]=?)\s+(?=\d)/g, "$1")
    .replace(/(\d)\s+[–-]\s+(?=\d)/g, "$1–")
    .replace(/(^|\s)€(?=\s|$)/g, "$1");
}

function dedupe(readings: Interpretation[]): Interpretation[] {
  const seen = new Set<string>();
  return readings.filter((r) => {
    const k = JSON.stringify(r);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** A token carries meaning only with a letter or a digit in it. */
const WORDLIKE = /[\p{L}\p{N}]/u;

/** Read one whitespace-free token. */
export function readToken(raw: string, ctx: ListQueryContext = {}): QueryToken {
  const range = parseMoneyRange(raw);
  if (range) return { raw, interpretations: [], range };

  const word = raw.replace(OUTER_PUNCT, "");
  const readings: Interpretation[] = [];
  const folded = foldDe(word);
  if (folded) readings.push({ kind: "text", folded });

  // An amount as a row prints it: „−12,50 €“ (U+2212) on an Ausgabe, „+12,50“
  // on an Einnahme. The sign is the row's direction, not part of the amount
  // the treasurer remembers, so it is read past.
  const cents = parseMoneyToken(word.replace(/^[-−+]/, ""));
  if (cents !== null) readings.push({ kind: "money", cents });

  readings.push(...idReadings(word));
  if (/^\d{4}$/.test(word)) {
    const y = Number(word);
    if (isTypedYear(y)) readings.push({ kind: "year", year: y });
  }
  readings.push(...dateReadings(word, ctx));
  return { raw, interpretations: dedupe(readings) };
}

/**
 * Split a query into tokens. Capped at `Q_MAX` characters; identical tokens
 * collapse; a token without a single letter or digit (`-`, `%`, `„“`) is
 * noise and dropped, so a stray dash never narrows the list.
 */
export function tokenize(q: string, ctx: ListQueryContext = {}): QueryToken[] {
  const seen = new Set<string>();
  const out: QueryToken[] = [];
  for (const raw of normaliseSpacing(q.slice(0, Q_MAX)).split(/\s+/)) {
    if (!raw || seen.has(raw)) continue;
    seen.add(raw);
    const token = readToken(raw, ctx);
    if (token.range) out.push(token);
    else if (WORDLIKE.test(raw) && token.interpretations.length > 0) {
      out.push(token);
    }
  }
  return out;
}

/** The tokens that constrain a match (range tokens only suggest). */
export function matchingTokens(tokens: readonly QueryToken[]): QueryToken[] {
  return tokens.filter((t) => t.interpretations.length > 0);
}

// money-paste: what a MoneyField makes of pasted text.
//
// Paste from anywhere: `EUR 1.234,56`, `1.234,56 €`, `€ 1,234.56`,
// `1 234,56`, `-12,50` from a bank statement, a column of amounts copied
// from a spreadsheet, rows of a banking CSV. All of it lands as an amount,
// and whatever changes meaning gets a sentence (a note) — never a silent
// drop. Money never follows a heuristic where it could be wrong: `1,234` in
// a German field stays as it is and the field asks (money-expr's
// `ambiguous`). Two numbers are never read as one: a date or an invoice number
// beside an amount (`4711 250,00`) is a question with the amount as its answer.
//
// Also the server's entry point for no-JS posts: `parseMoneyText` reads the
// typed text with exactly the rules the field uses.

import { baseNormalize } from "../smart-field/normalize-text.js";
import {
  MONEY_MAX_RAW,
  evaluateMoney,
  exceedsDecimals,
  fitGroups,
  formatAmountRaw,
  isGrouped,
  readOperand,
  settleMoney,
  tidyExpression,
  toMinor,
  type MoneyConfig,
  type MoneyRefusal,
  type MoneySettled,
} from "./money-expr.js";

export type MoneyNote =
  | { key: "moneySignDropped" }
  | { key: "moneyColumnSummed"; n: number }
  | { key: "moneyFirstLineOnly" }
  | { key: "moneyPasteLeftOut"; text: string }
  | { key: "moneyStartOp" }
  | { key: "moneyNoMinus" }
  /** Bidi control characters were removed (the foundation's sentence). */
  | { key: "bidiRemoved" }
  /**
   * One line held several amounts, or other numbers beside the one: the field
   * asks (chips) instead of picking. `choices` are raw operands, best first;
   * `at`/`to` is the raw range the answer replaces.
   */
  | {
      key: "moneyPastePick";
      choices: MoneyChoice[];
      at: number;
      to: number;
      /** A look-alike letter in a number (`1O,50`): the choice is its digit reading. */
      letter?: string;
    };

/** One answer to a paste question: the operand as the field will hold it. */
export interface MoneyChoice {
  raw: string;
  minor: number;
}

/** A column of more amounts than this is not summed (it is not a receipt pile). */
export const MONEY_MAX_TERMS = 100;

// ── Clean-up ──────────────────────────────────────────────────────────

const RAISED = "[⁰¹²³⁴⁵⁶⁷⁸⁹]";
/** `12⁵⁰`: cents set high, as on a price tag. */
const RAISED_CENTS = new RegExp(`(\\d)(${RAISED}{2})(?!${RAISED})`, "g");

/**
 * The foundation's baseNormalize, per cell: tabs and newlines are structure here.
 * It would turn a mark into digits (`1250²`, `12½`, `①`), so those characters
 * are taken out before and put back after. Raised cents become `12 50`, which the
 * field asks about.
 */
function clean(s: string, bidi: { found: boolean }): string {
  const marks: string[] = [];
  const n = baseNormalize(
    s
      .replace(RAISED_CENTS, (_, d: string, c: string) => `${d} ${c.normalize("NFKC")}`)
      .replace(/[\p{No}\p{So}]/gu, (c) =>
        /\d/.test(c.normalize("NFKC")) ? (marks.push(c), MARK) : c,
      ),
  );
  if (n.bidi) bidi.found = true;
  return n.text.replaceAll(MARK, () => marks.shift() ?? "");
}
/** Stands in for such a character meanwhile (never typed). */
const MARK = "\u{E001}";

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The field's currency, however it is written, as a whole word. */
function currencyPattern(cfg: MoneyConfig): RegExp {
  const words = new Set([cfg.currency, cfg.symbol]);
  if (cfg.currency === "EUR")
    for (const w of ["€", "EUR", "Euro"]) words.add(w);
  const alt = [...words]
    .sort((a, b) => b.length - a.length)
    .map(escapeRe)
    .join("|");
  return new RegExp(`(?<![\\p{L}])(?:${alt})(?![\\p{L}])`, "giu");
}

/** `1 234`, `1'234`, `1’234`: whole thousands with one kind of gap, never starting with a zero. */
const GAPS = "[1-9]\\d{0,2}([ '’])\\d{3}(?:\\1\\d{3})*";
const GAP_GROUPED = new RegExp(`^${GAPS}(?=$|[.,]\\d*$)`);

/** A number whose thousands stand apart, without the gaps; anything else as it is. */
const closeGaps = (s: string) =>
  s.replace(GAP_GROUPED, (whole) => whole.replace(/\D/g, ""));

// ── One amount ────────────────────────────────────────────────────────────

interface PastedAmount {
  /** The operand as the field will hold it (canonical where that is exact). */
  raw: string;
  negative: boolean;
  /** The field will ask about it (`1,234`). */
  ambiguous: boolean;
}

/**
 * A cell that is an amount and nothing else (currency and sign allowed), or
 * null. Canonical where no digit is lost (`€ 1,234.56` → `1.234,56`); a
 * number with more decimals than the currency keeps them (settle rounds and
 * says so); an ambiguous one keeps its text for the question.
 */
export function readPastedAmount(
  cell: string,
  cfg: MoneyConfig,
): PastedAmount | null {
  let s = cell.replace(currencyPattern(cfg), CUR);
  // `1 € 250,00 €`: a currency between two numbers keeps them apart.
  if (new RegExp(`\\d\\s*${CUR}\\s*\\d`).test(s)) return null;
  s = s.replaceAll(CUR, " ").replace(/\s+/g, " ").trim();
  let negative = false;
  const paren = /^\((.+)\)$/.exec(s);
  if (paren) {
    s = paren[1]!.trim();
    negative = true;
  }
  // `12,-`: no cents, and no minus.
  s = s.replace(/(\d)[.,]-{1,2}$/, "$1");
  if (s.startsWith("+")) s = s.slice(1).trim();
  else if (s.startsWith("-")) {
    s = s.slice(1).trim();
    negative = true;
  } else if (s.endsWith("-")) {
    // `12,50-`: how some bank statements print a debit.
    s = s.slice(0, -1).trim();
    negative = true;
  }
  s = closeGaps(s);
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;

  // `1,234,567` in a German field is not German, and it is not ambiguous
  // either: two comma groups can only be English thousands.
  if (s.split(cfg.decimal).length > 2 && isGrouped(s, cfg.decimal, cfg))
    s = s.replaceAll(cfg.decimal, "");
  const r = readOperand(s, cfg);
  if (r.kind !== "ok") return null;
  if (r.ambiguous) return { raw: s, negative, ambiguous: true };
  if (r.decimals <= cfg.minor) {
    return {
      raw: formatAmountRaw(toMinor(r.value, cfg.minor).minor, cfg),
      negative,
      ambiguous: false,
    };
  }
  // More decimals than the currency: kept so settle can round and say so,
  // grouped the way the field writes amounts.
  const whole = (r.whole || "0").replace(/\B(?=(\d{3})+(?!\d))/g, cfg.other);
  return {
    raw: whole + cfg.decimal + r.frac,
    negative,
    ambiguous: false,
  };
}

// ── One line ──────────────────────────────────────────────────────────────

interface Normalized {
  /** Raw chars to insert (compact, money-expr's alphabet). */
  raw: string;
  notes: MoneyNote[];
  /**
   * A complete amount, column or expression (not a digit or two finishing
   * what is typed): joined with `+` when it lands next to a number.
   */
  joinable: boolean;
  refused: MoneyRefusal["key"] | null;
  /** Several amounts in one line of text: the person picks (nothing inserted). */
  choices?: MoneyChoice[];
  /** The look-alike letter the choice replaced (`O` in `1O,50`). */
  letter?: string;
  /** What `refused` quotes (the unreadable text). */
  quote?: string;
}

/** `2026-09-01`, `09/01/2026`, `1-9-26`, `12:30`: a day or a time, not a sum. */
const DAY_OR_TIME =
  /^(?:\d{4}([-/])\d{1,2}\1\d{1,2}|\d{1,2}([-/])\d{1,2}\2(?:\d{4}|\d{2})|\d{1,2}:\d{2}(?::\d{2})?)$/;
const EXPRESSION = /^[-+*×xX/÷:]?[\d.,]+(?:[-+*×xX/÷:][\d.,]*)+$/;

/** Longest excerpt a note quotes. */
const QUOTE_MAX = 20;
const quote = (s: string) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > QUOTE_MAX ? t.slice(0, QUOTE_MAX - 1).trimEnd() + "…" : t;
};

function signed(a: PastedAmount, cfg: MoneyConfig, notes: MoneyNote[]): string {
  if (!a.negative) return a.raw;
  if (cfg.allowNegative) return "-" + a.raw;
  notes.push({ key: "moneySignDropped" });
  return a.raw;
}

/**
 * A pasted line that calculates, as the field holds it, or null. The operators
 * have to stand between the numbers: a space alone never joins two (`3 x 12 50`),
 * a sign that hugs its number is no operator (`4711 -250,00`), a number that
 * starts with a zero belongs to a phone (`089/123456`), and nothing is divided
 * by an amount (`4711/250,00`).
 */
function pastedSum(text: string): string | null {
  if (/[\d.,]\s+[-+](?=[\d.,])/.test(text)) return null;
  const raw = text
    .split(/([-+*×xX/÷:])/)
    .map((part) => closeGaps(part.trim()))
    .join("");
  return EXPRESSION.test(raw) &&
    !/(?:^|[^\d.,])0\d/.test(raw) &&
    !/\/\d*[.,]/.test(raw)
    ? raw
    : null;
}

/** A line of text, its cells (if it is a row) apart by tabs. */
function pasteLine(line: string, cfg: MoneyConfig): Normalized {
  const notes: MoneyNote[] = [];
  if (line === "") return { raw: "", notes, joinable: false, refused: null };

  // Digits only: typing, just faster (finishing `12,` with a pasted `50`).
  if (/^\d+$/.test(line))
    return { raw: line, notes, joinable: false, refused: null };

  // `12 50`: a gap before two digits is no thousands group (that needs three).
  // The likely reading is the cents, and it is asked, never settled silently
  // as 1.250,00.
  const gap = line
    .replace(currencyPattern(cfg), " ")
    .replace(/\s+/g, " ")
    .trim()
    .match(/^(\d{1,3}) (\d{2})$/);
  if (gap && cfg.minor === 2) {
    const raw = `${gap[1]}${cfg.decimal}${gap[2]}`;
    const r = readOperand(raw, cfg);
    if (r.kind === "ok")
      return {
        raw: "",
        notes,
        joinable: false,
        refused: null,
        choices: [{ raw, minor: Number(toMinor(r.value, cfg.minor).minor) }],
      };
  }

  const one = line.includes("\t") ? null : readPastedAmount(line, cfg);
  if (one)
    return {
      raw: signed(one, cfg, notes),
      notes,
      joinable: true,
      refused: null,
    };

  // The currency marked with one sentinel char (same length as the space it
  // becomes), so a number can be asked whether it stood next to a currency.
  const marked = line.replace(currencyPattern(cfg), CUR);
  const stripped = marked.replaceAll(CUR, " ");
  // A day is not a sum (2026 − 9 − 1), and none of its numbers is the amount.
  if (DAY_OR_TIME.test(stripped.trim())) {
    return { raw: "", notes, joinable: false, refused: "moneyNoAmount" };
  }
  const sum = cfg.calculate ? pastedSum(stripped.trim()) : null;
  if (sum) {
    // A pasted expression is accepted as typed text.
    let raw = sum.startsWith("+") ? sum.slice(1) : sum;
    if (raw.startsWith("-") && !cfg.allowNegative) {
      raw = raw.slice(1);
      notes.push({ key: "moneySignDropped" });
    }
    return { raw, notes, joinable: true, refused: null };
  }

  // Text with an amount in it: "Summe: 24,60 EUR", "01.09.2026 Bäcker 12,50".
  // A number is an amount only with money context: cents, a currency next to
  // it, or a total word before it. Never a date, a leading-zero number (a
  // phone area code) or a group of an IBAN. The one number of a text is taken.
  // With others beside it, or several candidates, it is a question: money never
  // follows a heuristic ("Summe: 48,90 EUR (davon MwSt 7,81 EUR)" must not
  // quietly become the 7,81).
  // A look-alike letter glued into a number (`1O,50`, `1O0`, `l2,50`): the
  // money is never guessed. The field asks with the digit reading as a chip
  // and names the letter.
  for (const w of marked.split(/\s+/)) {
    const word = w.replace(/^[(„"'[]+|[)“"'\].;:!?]+$/g, "");
    if (!/\d/.test(word) || !/^[\d.,OoIl]+$/.test(word)) continue;
    if (!/\d[OoIl]|[OoIl]\d/.test(word)) continue;
    const fixed = readPastedAmount(word.replace(/[Oo]/g, "0").replace(/[Il]/g, "1"), cfg);
    if (!fixed || fixed.ambiguous) continue;
    const r = readOperand(fixed.raw, cfg);
    if (r.kind !== "ok") continue;
    return {
      raw: "",
      notes,
      joinable: false,
      refused: null,
      choices: [{ raw: fixed.raw, minor: Number(toMinor(r.value, cfg.minor).minor) }],
      letter: word.match(/[OoIl]/)![0],
    };
  }
  const iban = [...marked.matchAll(IBAN_RUN)].map((m) => [m.index, m.index + m[0].length]);
  const candidates: Candidate[] = [];
  for (const m of stripped.matchAll(NUMBERS)) {
    const text = m[0];
    const at = m.index;
    const end = at + text.length;
    if (/^\d{1,2}\.\d{1,2}\.(\d{2}|\d{4})?$/.test(text)) continue;
    if (iban.some(([a, b]) => at >= a! && at < b!)) continue;
    // A number is bounded by space or punctuation, never by a letter or a mark:
    // `,50` is not an amount in `1O,50`, `12` is none in `12½`.
    if (/[\p{L}\p{No}]$/u.test(stripped.slice(0, at))) continue;
    if (/^(?:[\p{L}\p{No}]|[.,]\d)/u.test(stripped.slice(end))) continue;
    if (/^[-+(]?0\d/.test(text)) continue;
    const before = marked.slice(Math.max(0, at - 24), at);
    const nextToCurrency =
      new RegExp(`${CUR}\\s?$`).test(before) ||
      new RegExp(`^\\s?${CUR}`).test(marked.slice(end));
    const total = TOTAL_WORDS.test(before);
    const money =
      new RegExp(`[.,]\\d{1,${Math.max(1, cfg.minor)}}\\)?-?$`).test(text) ||
      /[.,]\d{3}/.test(text) ||
      nextToCurrency ||
      total;
    if (!money) continue;
    const amounts = [readPastedAmount(text, cfg)];
    // `Pos 3 250,00`: thousands set apart, or a number and an amount? Only
    // a total word or the currency right before it says that it is one.
    const gap = text.indexOf(" ");
    if (gap > 0 && !total && !new RegExp(`${CUR}\\s?$`).test(before))
      amounts.push(readPastedAmount(text.slice(gap + 1), cfg));
    const read = amounts.filter((a) => a !== null);
    if (read.length) candidates.push({ text, at, amounts: read });
  }
  const unreadable = (): Normalized => ({
    raw: "",
    notes,
    joinable: false,
    refused: "moneyUnreadablePaste",
    quote: quote(line),
  });
  const pick = candidates[0];
  if (!pick) {
    // Digits that are no amount are said as unreadable; text without digits
    // has no amount at all.
    return /\d/.test(stripped)
      ? unreadable()
      : { raw: "", notes, joinable: false, refused: "moneyNoAmount" };
  }
  const rest = (
    stripped.slice(0, pick.at) +
    " " +
    stripped.slice(pick.at + pick.text.length)
  )
    .replace(/\s+/g, " ")
    .replace(/^[\s:=,.;-]+|[\s:=,;-]+$/g, "")
    .trim();
  if (candidates.length > 1 || pick.amounts.length > 1 || /\d/.test(rest)) {
    const choices = rankChoices(stripped, candidates, cfg);
    return choices.length
      ? { raw: "", notes, joinable: false, refused: null, choices }
      : unreadable();
  }
  const raw = signed(pick.amounts[0]!, cfg, notes);
  if (rest) notes.push({ key: "moneyPasteLeftOut", text: quote(rest) });
  return { raw, notes, joinable: true, refused: null };
}

/** A number of a text that may be the amount, with its readings. */
interface Candidate {
  text: string;
  at: number;
  amounts: PastedAmount[];
}

/** The numbers of a text, thousands set apart (`1 234,56`) as one. */
const NUMBERS = new RegExp(
  `[-+(]?(?:${GAPS}(?![\\d'’])(?:[.,]\\d+)?|[\\d.,]*\\d[\\d.,]*)\\)?-?`,
  "g",
);

/** Stands in for a currency word while candidates are found (never typed). */
const CUR = "\u{E000}";
/** An IBAN-shaped run: two letters, two check digits, groups of four. */
const IBAN_RUN = /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,4})?\b/g;

/** Words that name the amount to take, and words that name a part of it. */
const TOTAL_WORDS =
  /(=|summe|gesamt|total|betrag|endbetrag|brutto|zu zahlen|rechnungsbetrag|amount|sum)[^\p{L}\d]*$/iu;
const PART_WORDS =
  /(mwst|ust|steuer|davon|netto|vat|tax|rabatt|skonto)[^\p{L}\d]*$/iu;

/** Distinct readings, best first: a total word before it, then the rest in order, parts last. */
function rankChoices(
  text: string,
  found: Candidate[],
  cfg: MoneyConfig,
): MoneyChoice[] {
  const scored = found.map((t, i) => {
    const before = text.slice(Math.max(0, t.at - 24), t.at);
    const score = TOTAL_WORDS.test(before) ? 0 : PART_WORDS.test(before) ? 2 : 1;
    return { t, i, score };
  });
  scored.sort((x, y) => x.score - y.score || x.i - y.i);
  const out: MoneyChoice[] = [];
  for (const a of scored.flatMap(({ t }) => t.amounts)) {
    const r = readOperand(a.raw, cfg);
    if (r.kind !== "ok") continue;
    // `1,234` in a German text: both of its readings.
    const values = r.ambiguous ? [r.ambiguous.thousands, r.value] : [r.value];
    for (const value of values) {
      const cents = toMinor(value, cfg.minor).minor;
      const minor = a.negative && cfg.allowNegative ? -cents : cents;
      if (out.length === MONEY_MAX_CHOICES) return out;
      if (out.some((c) => c.minor === Number(minor))) continue;
      out.push({
        raw: r.ambiguous || minor < 0n ? formatAmountRaw(minor, cfg) : a.raw,
        minor: Number(minor),
      });
    }
  }
  return out;
}

/** At most this many chips for one paste question. */
export const MONEY_MAX_CHOICES = 3;

/**
 * A list of amounts looks like one: every item carries its cents or the
 * currency, or none does. `4711; 250,00` is a number and an amount.
 */
function alike(cells: string[], cfg: MoneyConfig): boolean {
  const cents = new RegExp(`[.,]\\d{1,${Math.max(1, cfg.minor)}}\\)?-?$`);
  const money = cells.filter((c) => {
    const bare = c.replace(currencyPattern(cfg), " ").trim();
    return bare !== c.trim() || cents.test(bare);
  });
  return money.length === 0 || money.length === cells.length;
}

/**
 * One line that is a list of amounts and nothing else: `12,50 €, 3,20 €,
 * 8,90 €`, `12,50; 3,20`, `12,50 3,20 8,90`. Separated by spaces, every item
 * must carry its cents, so `1 234,56` (a grouped amount) is never split.
 */
function inlineList(line: string, cfg: MoneyConfig): PastedAmount[] | null {
  const read = (cells: string[]) => {
    const c = cells.map((x) => x.trim()).filter((x) => x !== "");
    if (c.length < 2 || !alike(c, cfg)) return null;
    const all = c.map((x) => readPastedAmount(x, cfg));
    return all.every((a) => a !== null && !a.ambiguous)
      ? (all as PastedAmount[])
      : null;
  };
  if (line.includes(";")) return read(line.split(";"));
  // `12,50 / 3,20 / 8,90 EUR` is a list a receipt or a mail wrote, never a
  // division: money divided by money means nothing. A slash splits when the
  // line names a currency or when every side carries its cents. A bare
  // `10 / 3` stays an expression, as typed.
  if (line.includes("/")) {
    const parts = line.split("/");
    const named = currencyPattern(cfg).test(line);
    const cents = new RegExp(`[.,]\\d{1,${Math.max(1, cfg.minor)}}\\s*$`);
    const bare = (p: string) => p.replace(currencyPattern(cfg), " ").trim();
    if (named || parts.every((p) => cents.test(bare(p)))) {
      const list = read(parts);
      if (list) return list;
    }
  }
  const comma = read(line.split(/,\s+/));
  if (comma) return comma;
  const words = line
    .replace(currencyPattern(cfg), " ")
    .trim()
    .split(/\s+/);
  const cents = new RegExp(`[.,]\\d{1,${Math.max(1, cfg.minor)}}\\)?-?$`);
  if (words.length > 1 && words.every((w) => cents.test(w))) return read(words);
  return null;
}

// ── The whole paste ───────────────────────────────────────────────────────

/**
 * Pasted text → raw chars to insert, notes, and whether it is a complete
 * amount. Columns (two or more lines, or tab-separated cells, each an amount)
 * become `a+b+c`; rows of a table become the one column that holds an amount
 * in every row; a header line without digits is skipped.
 */
export function normalizeMoneyPaste(
  text: string,
  cfg: MoneyConfig,
): Normalized {
  // Bidi controls are removed and said once.
  const bidi = { found: false };
  const n = normalizeRows(text, cfg, bidi);
  if (bidi.found) n.notes.unshift({ key: "bidiRemoved" });
  return n;
}

function normalizeRows(
  text: string,
  cfg: MoneyConfig,
  bidi: { found: boolean },
): Normalized {
  let rows = text
    .split(/\r\n|\r|\n/)
    .map((l) => l.split("\t").map((c) => clean(c, bidi)))
    .filter((r) => r.some((c) => c !== ""));
  if (rows.length === 0)
    return { raw: "", notes: [], joinable: false, refused: null };
  if (rows.length > 1 && !rows[0]!.some((c) => /\d/.test(c)))
    rows = rows.slice(1); // a header
  const cells = (r: string[]) => r.filter((c) => c !== "");
  const lineOf = (r: string[]) => cells(r).join("\t");

  let column: PastedAmount[] | null = null;
  if (rows.length === 1 && cells(rows[0]!).length <= 1) {
    column = inlineList(lineOf(rows[0]!), cfg);
    if (!column) return pasteLine(lineOf(rows[0]!), cfg);
  } else if (rows.length === 1) {
    const row = cells(rows[0]!);
    const all = row.map((c) => readPastedAmount(c, cfg));
    if (alike(row, cfg) && all.every((a) => a !== null))
      column = all as PastedAmount[];
  } else {
    // The one column index where every row holds an amount. Two such columns
    // (Betrag and Saldo of a statement) is a guess we do not make.
    const width = Math.max(...rows.map((r) => r.length));
    const hits: number[] = [];
    for (let i = 0; i < width; i++) {
      if (
        rows.every(
          (r) => r[i] !== undefined && readPastedAmount(r[i]!, cfg) !== null,
        )
      )
        hits.push(i);
    }
    if (hits.length === 1)
      column = rows.map((r) => readPastedAmount(r[hits[0]!]!, cfg)!);
    else if (hits.length === 0 && rows.every((r) => cells(r).length === 1)) {
      const all = rows.map((r) => readPastedAmount(cells(r)[0]!, cfg));
      if (all.every((a) => a !== null)) column = all as PastedAmount[];
    }
  }

  if (!column || column.length > MONEY_MAX_TERMS || !cfg.calculate) {
    const first = pasteLine(lineOf(rows[0]!), cfg);
    if (rows.length > 1) first.notes.push({ key: "moneyFirstLineOnly" });
    return first;
  }

  const notes: MoneyNote[] = [];
  let terms = column;
  let signs = terms.map((t) => t.negative);
  if (signs.every(Boolean) && !cfg.allowNegative) {
    // A column of debits: the amounts are what is meant.
    signs = signs.map(() => false);
    notes.push({ key: "moneySignDropped" });
  } else if (signs[0] && !cfg.allowNegative) {
    // Mixed signs keep their meaning as operators; the sum starts with a
    // positive amount, so no leading minus is needed.
    const lead = signs.findIndex((s) => !s);
    terms = [terms[lead]!, ...terms.slice(0, lead), ...terms.slice(lead + 1)];
    signs = terms.map((t) => t.negative);
  }
  const raw = terms
    .map((t, i) => (signs[i] ? "-" : i === 0 ? "" : "+") + t.raw)
    .join("");
  notes.push({ key: "moneyColumnSummed", n: terms.length });
  return { raw, notes, joinable: true, refused: null };
}

export interface MoneyPasteResult {
  raw: string;
  /** Raw caret index after the paste. */
  caret: number;
  notes: MoneyNote[];
  /** Nothing usable in the paste (the field shows the refusal, value unchanged). */
  refused: MoneyRefusal | null;
}

const isNumChar = (c: string | undefined) =>
  c !== undefined && /[\d.,]/.test(c);

/**
 * Paste `text` over the raw selection [a, b). A complete amount next to a
 * number is joined with `+` (the receipts pile up); a bare digit string is
 * typing (a third decimal is refused as it would be typed); the calculator
 * tidy-up runs over the result.
 */
export function pasteInto(
  raw: string,
  a: number,
  b: number,
  text: string,
  cfg: MoneyConfig,
): MoneyPasteResult {
  const n = normalizeMoneyPaste(text, cfg);
  const glyph = [...text.trim()][0] ?? "";
  const unchanged = (key: MoneyRefusal["key"] | null): MoneyPasteResult => ({
    raw,
    caret: b,
    notes: n.notes,
    refused: key ? { key, glyph, quote: n.quote } : null,
  });
  if (n.refused) return unchanged(n.refused);
  if (n.choices) {
    // Nothing goes in: the field asks which amount was meant.
    return {
      raw,
      caret: b,
      notes: [
        ...n.notes,
        { key: "moneyPastePick", choices: n.choices, at: a, to: b, letter: n.letter },
      ],
      refused: null,
    };
  }
  if (n.raw === "") return unchanged(null);

  const left = raw.slice(0, a);
  const right = raw.slice(b);
  let mid = n.raw;
  if (n.joinable && cfg.calculate) {
    if (isNumChar(left.at(-1)) && isNumChar(mid[0])) mid = "+" + mid;
    if (isNumChar(right[0]) && isNumChar(mid.at(-1))) mid = mid + "+";
  }
  if (!n.joinable) {
    // Digits typed by the clipboard: the typing rule for decimals holds.
    const from = left.search(/[\d.,]*$/);
    const to = right.search(/[^\d.,]|$/);
    if (exceedsDecimals(left.slice(from) + mid + right.slice(0, to), cfg)) {
      return unchanged("moneyThirdDecimal");
    }
    const next = fitGroups(left + mid + right, left.length + mid.length, cfg);
    return { ...next, notes: n.notes, refused: null };
  }

  const t = tidyExpression(left + mid + right, left.length + mid.length, cfg);
  if (t.raw.length > MONEY_MAX_RAW) return unchanged("moneyTooLong");
  const notes = [...n.notes];
  if (t.droppedStartOp) notes.push({ key: "moneyStartOp" });
  if (t.droppedMinus && !notes.some((x) => x.key === "moneySignDropped")) {
    notes.push({ key: "moneyNoMinus" });
  }
  return { raw: t.raw, caret: t.caret, notes, refused: null };
}

/**
 * The server's reading of a posted text (no-JS, or a payload that is not
 * cents): the paste path into an empty field, then settle. Same rules, same
 * module as the field, so the page and the server can never disagree.
 */
export function parseMoneyText(
  text: string,
  cfg: MoneyConfig,
): MoneySettled & { notes: MoneyNote[] } {
  // A posted leading minus where negatives are off is the value's problem,
  // as it is for a prefill: nobody saw a „Minus weggelassen" note, so the
  // server never turns „-5" into +5,00. The rest of the text
  // still takes the paste path's tidying.
  const trimmed = text.trim();
  const minus =
    !cfg.allowNegative && /^[-−–]/.test(trimmed) && /\d/.test(trimmed);
  const p = pasteInto("", 0, 0, minus ? trimmed.slice(1) : text, cfg);
  const settled = settleMoney(minus ? `-${p.raw}` : p.raw, cfg);
  if (p.raw !== "" || trimmed === "") return { ...settled, notes: p.notes };
  // Refused, or a question nobody is there to answer: no amount, and not an
  // empty field either.
  return {
    ...settleMoney("", cfg),
    raw: trimmed,
    eval: {
      ...evaluateMoney("", cfg),
      verdict: "malformed",
      issue: { key: "moneyUnreadable", text: trimmed },
    },
    notes: p.notes,
  };
}

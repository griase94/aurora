// money-paste: what a MoneyField makes of pasted text.
//
// Paste from anywhere: `EUR 1.234,56`, `1.234,56 €`, `€ 1,234.56`,
// `1 234,56`, `-12,50` from a bank statement, a column of amounts copied
// from a spreadsheet, rows of a banking CSV. All of it lands as an amount,
// and whatever changes meaning gets a sentence (a note) — never a silent
// drop. Money never follows a heuristic where it could be wrong: `1,234` in
// a German field stays as it is and the field asks (money-expr's
// `ambiguous`).
//
// Also the server's entry point for no-JS posts: `parseMoneyText` reads the
// typed text with exactly the rules the field uses.

import { baseNormalize } from "../smart-field/normalize-text.js";
import {
  MONEY_MAX_RAW,
  exceedsDecimals,
  formatAmountRaw,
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
   * One line held several amounts and none is plainly the one: the field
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

/** The foundation's baseNormalize, per cell: tabs and newlines are structure here. */
function clean(s: string, bidi: { found: boolean }): string {
  const n = baseNormalize(s);
  if (n.bidi) bidi.found = true;
  return n.text;
}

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

/** `1 234,56`, `1'234.56`, `1’234.56`: grouping that is not a separator. */
const GROUP_GAPS = /(\d)[ '’](?=\d{3}(?!\d))/g;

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
  let s = cell.replace(currencyPattern(cfg), " ").replace(/\s+/g, " ").trim();
  let negative = false;
  const paren = /^\((.+)\)$/.exec(s);
  if (paren) {
    s = paren[1]!.trim();
    negative = true;
  }
  if (s.startsWith("+")) s = s.slice(1).trim();
  else if (s.startsWith("-")) {
    s = s.slice(1).trim();
    negative = true;
  } else if (s.endsWith("-")) {
    // `12,50-`: how some bank statements print a debit.
    s = s.slice(0, -1).trim();
    negative = true;
  }
  s = s.replace(GROUP_GAPS, "$1");
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;

  let r = readOperand(s, cfg);
  if (r.kind !== "ok") {
    // `1,234,567` in a German field is not German, and it is not ambiguous
    // either: two comma groups can only be English thousands.
    const mirror = { ...cfg, decimal: cfg.other, other: cfg.decimal };
    const m = readOperand(s, mirror);
    if (m.kind !== "ok" || m.ambiguous) return null;
    r = m;
  }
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

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const EXPRESSION = /^[-+*×xX/÷:]?[\d.,]+(?:[-+*×xX/÷:][\d.,]*)+$/;

/** Longest excerpt a note quotes. */
const QUOTE_MAX = 20;
const quote = (s: string) =>
  s.length > QUOTE_MAX ? s.slice(0, QUOTE_MAX - 1).trimEnd() + "…" : s;

function signed(a: PastedAmount, cfg: MoneyConfig, notes: MoneyNote[]): string {
  if (!a.negative) return a.raw;
  if (cfg.allowNegative) return "-" + a.raw;
  notes.push({ key: "moneySignDropped" });
  return a.raw;
}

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

  const one = readPastedAmount(line, cfg);
  if (one)
    return {
      raw: signed(one, cfg, notes),
      notes,
      joinable: true,
      refused: null,
    };

  // The currency marked with one sentinel char (same length as the space it
  // becomes), so a number can be asked whether it stood next to a currency.
  const marked = line.replace(currencyPattern(cfg), CUR).replace(GROUP_GAPS, "$1");
  const stripped = marked.replaceAll(CUR, " ");
  const compact = stripped.replace(/\s+/g, "");
  // A date is not a sum (2026 − 9 − 1), and none of its numbers is the amount.
  if (ISO_DATE.test(compact)) {
    return { raw: "", notes, joinable: false, refused: "moneyNoAmount" };
  }
  if (cfg.calculate && EXPRESSION.test(compact)) {
    // A pasted expression is accepted as typed text.
    let raw = compact.startsWith("+") ? compact.slice(1) : compact;
    if (raw.startsWith("-") && !cfg.allowNegative) {
      raw = raw.slice(1);
      notes.push({ key: "moneySignDropped" });
    }
    return { raw, notes, joinable: true, refused: null };
  }

  // Text with an amount in it: "Summe: 24,60 EUR", "01.09.2026 Bäcker 12,50".
  // A number is an amount only with money context: cents, a currency next to
  // it, or a total word before it. Never a date, a leading-zero number (a
  // phone area code) or a group of an IBAN. One candidate is taken; several
  // are a question: money never follows a heuristic ("Summe: 48,90 EUR
  // (davon MwSt 7,81 EUR)" must not quietly become the 7,81).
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
  const candidates = [...stripped.matchAll(/[-+(]?[\d.,]*\d[\d.,]*\)?-?/g)]
    .map((m) => ({
      text: m[0],
      at: m.index,
      amount: readPastedAmount(m[0], cfg),
    }))
    .filter((t) => {
      if (t.amount === null || /^\d{1,2}\.\d{1,2}\.(\d{2}|\d{4})?$/.test(t.text)) return false;
      if (iban.some(([a, b]) => t.at >= a! && t.at < b!)) return false;
      // A number is bounded by space or punctuation, never by a letter:
      // `,50` is not an amount in `1O,50`.
      const prevCh = stripped[t.at - 1] ?? "";
      const nextCh = stripped[t.at + t.text.length] ?? "";
      if (/\p{L}/u.test(prevCh) || /\p{L}/u.test(nextCh)) return false;
      const digits = t.text.replace(/^[-+(]/, "");
      if (/^0\d/.test(digits)) return false;
      const before = marked.slice(Math.max(0, t.at - 24), t.at);
      const after = marked.slice(t.at + t.text.length, t.at + t.text.length + 2);
      return (
        new RegExp(`[.,]\\d{1,${Math.max(1, cfg.minor)}}\\)?-?$`).test(t.text) ||
        /[.,]\d{3}/.test(t.text) ||
        before.endsWith(CUR) ||
        before.endsWith(CUR + " ") ||
        after.startsWith(CUR) ||
        after.startsWith(" " + CUR) ||
        TOTAL_WORDS.test(before)
      );
    });
  if (candidates.length === 0) {
    // Digits that are no amount are said as unreadable; text without digits
    // has no amount at all.
    return /\d/.test(stripped)
      ? { raw: "", notes, joinable: false, refused: "moneyUnreadablePaste", quote: quote(line.trim()) }
      : { raw: "", notes, joinable: false, refused: "moneyNoAmount" };
  }
  if (candidates.length > 1) {
    const choices = rankChoices(stripped, candidates, cfg);
    if (choices.length > 1)
      return { raw: "", notes, joinable: false, refused: null, choices };
  }
  const pick = candidates[0]!;
  const raw = signed(pick.amount!, cfg, notes);
  const rest = (
    stripped.slice(0, pick.at) +
    " " +
    stripped.slice(pick.at + pick.text.length)
  )
    .replace(/\s+/g, " ")
    .replace(/^[\s:=,.;-]+|[\s:=,;-]+$/g, "")
    .trim();
  if (rest) notes.push({ key: "moneyPasteLeftOut", text: quote(rest) });
  return { raw, notes, joinable: true, refused: null };
}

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
  found: { text: string; at: number; amount: PastedAmount | null }[],
  cfg: MoneyConfig,
): MoneyChoice[] {
  const scored = found.map((t, i) => {
    const before = text.slice(Math.max(0, t.at - 24), t.at);
    const score = TOTAL_WORDS.test(before) ? 0 : PART_WORDS.test(before) ? 2 : 1;
    return { t, i, score };
  });
  scored.sort((x, y) => x.score - y.score || x.i - y.i);
  const out: MoneyChoice[] = [];
  for (const { t } of scored) {
    const a = t.amount!;
    if (a.ambiguous) continue;
    const r = readOperand(a.raw, cfg);
    if (r.kind !== "ok") continue;
    const minor = Number(toMinor(r.value, cfg.minor).minor);
    if (out.some((c) => c.minor === minor)) continue;
    out.push({ raw: a.raw, minor });
    if (out.length === MONEY_MAX_CHOICES) break;
  }
  return out;
}

/** At most this many chips for one paste question. */
export const MONEY_MAX_CHOICES = 3;

/**
 * One line that is a list of amounts and nothing else: `12,50 €, 3,20 €,
 * 8,90 €`, `12,50; 3,20`, `12,50 3,20 8,90`. Separated by spaces, every item
 * must carry its cents, so `1 234,56` (a grouped amount) is never split.
 */
function inlineList(line: string, cfg: MoneyConfig): PastedAmount[] | null {
  const read = (cells: string[]) => {
    const c = cells.map((x) => x.trim()).filter((x) => x !== "");
    if (c.length < 2) return null;
    const all = c.map((x) => readPastedAmount(x, cfg));
    return all.every((a) => a !== null && !a.ambiguous)
      ? (all as PastedAmount[])
      : null;
  };
  if (line.includes(";")) return read(line.split(";"));
  // `12,50 / 3,20 / 8,90 EUR` is a list a receipt or a mail wrote, never a
  // division: money divided by money means nothing. A slash splits when it is
  // spaced, when the line names a currency, or when every side carries its
  // cents. Only a TYPED `/` divides (`10/3`), and a pasted bare `10/3` stays
  // an expression.
  if (line.includes("/")) {
    const parts = line.split("/");
    const named = currencyPattern(cfg).test(line);
    const cents = new RegExp(`[.,]\\d{1,${Math.max(1, cfg.minor)}}\\s*$`);
    const bare = (p: string) => p.replace(currencyPattern(cfg), " ").trim();
    if (/\s\/|\/\s/.test(line) || named || parts.every((p) => cents.test(bare(p)))) {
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
  const lineOf = (r: string[]) => cells(r).join(" ");

  let column: PastedAmount[] | null = null;
  if (rows.length === 1 && cells(rows[0]!).length <= 1) {
    column = inlineList(lineOf(rows[0]!), cfg);
    if (!column) return pasteLine(lineOf(rows[0]!), cfg);
  } else if (rows.length === 1) {
    const all = cells(rows[0]!).map((c) => readPastedAmount(c, cfg));
    if (all.every((a) => a !== null)) column = all as PastedAmount[];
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
  if (!cfg.allowNegative && /^[-−–]/.test(trimmed) && /\d/.test(trimmed)) {
    const p = pasteInto("", 0, 0, trimmed.slice(1), cfg);
    return { ...settleMoney(`-${p.raw}`, cfg), notes: p.notes };
  }
  const p = pasteInto("", 0, 0, text, cfg);
  return { ...settleMoney(p.raw, cfg), notes: p.notes };
}


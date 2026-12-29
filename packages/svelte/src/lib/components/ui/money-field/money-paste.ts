// money-paste: what a MoneyField makes of pasted text.
//
// Paste from anywhere: `EUR 1.234,56`, `1.234,56 €`, `€ 1,234.56`,
// `1 234,56`, `-12,50` from a bank statement, a column of amounts copied
// from a spreadsheet, rows of a banking CSV. All of it lands as an amount,
// and whatever changes meaning gets a sentence (a note) — never a silent
// drop. Money never follows a heuristic where it could be wrong: `1,234` in
// a German field stays as it is and the field asks (money-expr's
// `ambiguous`). Two numbers are never read as one: a date or an invoice number
// beside an amount (`4711 250,00`) is a question with the amount as its answer,
// and so is a text that could be a sum or not (`4711 -250,00`).
//
// Also the server's entry point for no-JS posts: `parseMoneyText` reads the
// typed text with exactly the rules the field uses.

import { baseNormalize } from "../smart-field/normalize-text.js";
import {
  MONEY_MAX_RAW,
  deleteFrom,
  digitsExceed,
  evaluateMoney,
  formatAmountRaw,
  isGrouped,
  markCuts,
  putDigits,
  readCuts,
  readOperand,
  settleMoney,
  splitAt,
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
const RAISED_CENTS = new RegExp(`(\\d)([.,]?)(${RAISED}{2})(?!${RAISED})`, "g");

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
      .replace(
        RAISED_CENTS,
        (_, d: string, sep: string, c: string) => d + (sep || " ") + c.normalize("NFKC"),
      )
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
  if (cfg.currency === "USD") words.add("US$");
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
  if (s.startsWith("+")) {
    s = s.slice(1).trim();
    // `+49 171 234 567` is a phone before it is an amount.
    if (s.includes(" ") && !/[.,]\d*$/.test(s) && !currencyPattern(cfg).test(cell)) return null;
  }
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

/**
 * What may be a day, a month or a time: `16.12.`, `16.12.2026`, `2026-09-01`,
 * `09/01/2026`, `1-9-26`, `10/2026`, `12:30`. Whether it is one, `isDay` says.
 */
const DAY_OR_TIME = new RegExp(
  "(?<![\\d.,:/-])(?:" +
    [
      "\\d{1,2}\\.\\d{1,2}\\.(?:\\d{4}|\\d{2})?",
      "\\d{4}(\\s?[-/]\\s?)\\d{1,2}\\1\\d{1,2}",
      "\\d{1,2}(\\s?[-/]\\s?)\\d{1,2}\\2\\d{4}",
      "\\d{1,2}([-/])\\d{1,2}\\3\\d{2}",
      "\\d{1,2}/\\d{4}",
      "\\d{1,2}:\\d{2}(?::\\d{2})?",
    ].join("|") +
    ")(?![\\d.,:/])",
  "g",
);
/** `50-20-10` and `2:75` are none: there is no such day, no such minute. */
function isDay(text: string): boolean {
  const n = text.split(/\D+/).filter(Boolean).map(Number);
  if (text.includes(":")) return n[0]! <= 24 && n.slice(1).every((x) => x < 60);
  const year = n.find((x) => x > 99);
  if (year !== undefined && (year < 1900 || year > 2100)) return false;
  const rest = year === undefined ? n.slice(0, 2) : n.filter((x) => x !== year);
  const [a = 1, b = 1] = rest;
  return Math.min(a, b) >= 1 && Math.min(a, b) <= 12 && Math.max(a, b) <= (rest.length > 1 ? 31 : 12);
}
const EXPRESSION = /^[-+*×xX/÷:]?[\d.,]+(?:[-+*×xX/÷:][\d.,]*)+$/;

/** Longest excerpt a note quotes. */
const QUOTE_MAX = 20;
const quote = (s: string) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > QUOTE_MAX ? t.slice(0, QUOTE_MAX - 1).trimEnd() + "…" : t;
};
/** An excerpt that hides no number: the words between them give way; null where there is no room. */
const quoteNumbers = (s: string): string | null => {
  const digits = (t: string) => t.replace(/\D/g, "");
  const short = [quote(s), (s.match(/\S*\d\S*/g) ?? []).join(" … ")];
  return short.find((t) => t.length <= QUOTE_MAX && digits(t) === digits(s)) ?? null;
};

function signed(a: PastedAmount, cfg: MoneyConfig, notes: MoneyNote[]): string {
  if (!a.negative) return a.raw;
  if (cfg.allowNegative) return "-" + a.raw;
  notes.push({ key: "moneySignDropped" });
  return a.raw;
}

/** What an operand of a pasted sum ends with if it is money: its cents or the currency. */
const isMoney = (part: string, cfg: MoneyConfig) =>
  part.includes(CUR) || centsPattern(cfg).test(part.trim());

/** The mark a number writes its cents with. */
const centsMark = (cell: string, cfg: MoneyConfig) => centsPattern(cfg).exec(cell)?.[0][0];

/**
 * A pasted line that calculates, as the field holds it, or null. The operators
 * have to stand between the numbers: a space alone never joins two (`3 x 12 50`,
 * `10/15 250`), a colon with a space after it only is punctuation (`4711: 250,00`),
 * and a number that starts with a zero belongs to a phone (`089/123456`).
 * `sure` is false where a number that carries no cents stands before an amount
 * and a dash or a slash may only keep them apart (`4711 - 250,00`, `4711 / 250,00`,
 * `4711 -250,00`), and where the two write their cents with different marks.
 */
function pastedSum(marked: string, cfg: MoneyConfig): { raw: string; sure: boolean } | null {
  const pieces = marked.split(/([-+*×xX/÷:])/);
  const parts = pieces.filter((_, i) => i % 2 === 0);
  const bare = parts.map((p) => p.replaceAll(CUR, " ").trim());
  const raw = pieces
    .map((p, i) => (i % 2 === 0 ? closeGaps(bare[i / 2]!) : p))
    .join("");
  if (!EXPRESSION.test(raw) || /(?:^|[^\d.,])0\d/.test(raw)) return null;
  let sure = true;
  for (let i = 1; i < pieces.length; i += 2) {
    const op = pieces[i]!;
    const [left, right] = [(i - 1) / 2, (i + 1) / 2];
    const before = /\s$/.test(pieces[i - 1]!);
    const after = /^\s/.test(pieces[i + 1]!);
    if (op === ":" && (before !== after || bare[left] === "")) return null;
    // The sign in front, and an operator the text ends in.
    if (bare[left] === "" || bare[right] === "") continue;
    if ((!before || !after) && bare.some((p) => p.includes(" "))) return null;
    const apart =
      op === "/" || op === "-" ? before || after : op === "+" ? before !== after : false;
    const other = centsMark(bare[left]!, cfg) !== centsMark(bare[right]!, cfg);
    const label = isMoney(parts[right]!, cfg)
      ? !isMoney(parts[left]!, cfg) || other
      : // `250,00 € / 4711`: too long for a number to divide by.
        parts[left]!.includes(CUR) && /^\d{3,}$/.test(bare[right]!);
    if (apart && label) sure = false;
  }
  return { raw, sure };
}

/**
 * `12 50`, `12, 50` and `1. 250,00`: one amount with a gap, or two numbers.
 * The likely reading is asked, never settled silently as 1.250,00 or 62,00.
 */
function gapQuestion(line: string, cfg: MoneyConfig): MoneyChoice[] | null {
  // `12 € 13 €` are two amounts and no gap, `€ 12 50 €` is one amount.
  const marked = line.replace(currencyPattern(cfg), CUR);
  if (marked.split(CUR).length > 2 && new RegExp(`\\d\\s*${CUR}\\s*\\d`).test(marked)) return null;
  const m = line
    .replace(currencyPattern(cfg), " ")
    .replace(/\s+/g, " ")
    .trim()
    .match(/^(\d[\d.,]*?)([.,]?) (\d{2,3}|\d{3}[.,]\d{1,2})$/);
  if (!m) return null;
  const [, head = "", sep = "", tail = ""] = m;
  const whole = readOperand(head, cfg);
  if (whole.kind !== "ok" || whole.decimals > 0 || whole.trailingSep) return null;
  if (sep === "" && (tail.length !== 2 || cfg.minor !== 2)) return null;
  const joined = readPastedAmount(head + (sep || cfg.decimal) + tail, cfg);
  const out = joined ? choicesOf(joined, cfg) : [];
  // `1. 250` counts its lines, `12, 50` may be a list.
  const alone = sep === "." || tail.length > 3 ? readPastedAmount(tail, cfg) : null;
  if (alone) out.push(...choicesOf(alone, cfg));
  else if (sep !== "" && cfg.calculate) out.push(...sumChoice(`${head}+${tail}`, cfg));
  return out.length ? distinct(out) : null;
}

/** A line of text, its cells (if it is a row) apart by tabs. */
function pasteLine(text: string, cfg: MoneyConfig): Normalized {
  const notes: MoneyNote[] = [];
  const one = text.includes("\t") ? null : readPastedAmount(text, cfg);
  // `250,- 47`, `2 x 250,-`: no cents, and no minus.
  const line = one
    ? text
    : text.replace(
        /(\d)[.,]-{1,2}(?![\d-])/g,
        `$1${cfg.minor > 0 ? cfg.decimal + "0".repeat(cfg.minor) : ""}`,
      );
  if (line === "") return { raw: "", notes, joinable: false, refused: null };

  // Digits only: typing, just faster (finishing `12,` with a pasted `50`).
  if (/^\d+$/.test(line))
    return { raw: line, notes, joinable: false, refused: null };

  const question = (choices: MoneyChoice[], letter?: string): Normalized => ({
    raw: "",
    notes,
    joinable: false,
    refused: null,
    choices,
    letter,
  });
  const gap = gapQuestion(line, cfg);
  if (gap) return question(gap);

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
  const undated = marked.replace(DAY_OR_TIME, (d) => (isDay(d) ? MARK.repeat(d.length) : d));
  if (/\d/.test(marked) && !/[\d\p{L}]/u.test(undated))
    return { raw: "", notes, joinable: false, refused: "moneyNoAmount" };
  const sum = cfg.calculate && undated === marked ? pastedSum(marked.trim(), cfg) : null;
  if (sum?.sure) {
    // A pasted expression is accepted as typed text.
    let raw = sum.raw.startsWith("+") ? sum.raw.slice(1) : sum.raw;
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
    return question(
      choicesOf({ ...fixed, negative: false }, cfg),
      word.match(/[OoIl]/)![0],
    );
  }
  const unreadable = (): Normalized => ({
    raw: "",
    notes,
    joinable: false,
    refused: "moneyUnreadablePaste",
    quote: quote(line),
  });
  const iban = [...marked.matchAll(IBAN_RUN)].map((m) => [m.index, m.index + m[0].length]);
  const candidates: Candidate[] = [];
  // A number that may be the amount, and was not read as one.
  let doubt = false;
  const ownCents = new RegExp(
    cfg.minor > 0 ? `\\d\\${cfg.decimal}\\d{${cfg.minor}}\\)?-?$` : "(?!)",
  );
  for (const m of undated.matchAll(NUMBERS)) {
    // `(Summe 48,90)`, `(48,90 netto)`: one bracket alone belongs to the words.
    const lone = m[0].startsWith("(") !== /\)-?$/.test(m[0]);
    const opened = lone && m[0].startsWith("(") ? 1 : 0;
    // `250,00,` and `250,00.`: the text goes on, or ends.
    const text = (lone ? m[0].replace(/^\(|\)-?$/g, "") : m[0]).replace(/[.,]+$/, "");
    const at = m.index + opened;
    const end = at + text.length;
    if (iban.some(([a, b]) => at >= a! && at < b!)) continue;
    // A number is bounded by space or punctuation, never by a letter or a mark:
    // `,50` is not an amount in `1O,50`, `12` is none in `12½`.
    if (
      /[\p{L}\p{No}]$/u.test(stripped.slice(0, at)) ||
      /^(?:[\p{L}\p{No}]|[.,]\d)/u.test(stripped.slice(end))
    ) {
      doubt ||= ownCents.test(text);
      continue;
    }
    if (/^[-+(]?0\d/.test(text)) continue;
    const after = marked.slice(end);
    // `1,5 Mio. €` is not 1,50, and nothing else in the text is the amount.
    if (SCALE_WORD.test(after)) return unreadable();
    const counts = UNIT.test(after);
    doubt ||= counts;
    // `€19%`: a share, whatever stands before it.
    if (/^\s?[%‰]/.test(after)) continue;
    const before = marked.slice(Math.max(0, at - 24), at);
    // A currency that touches one number and stands a space from the other
    // belongs to the one it touches: `4711 €250.00`, `250,00€ 4711`. A share
    // takes none: `250 €19%`.
    const nextToCurrency =
      new RegExp(`(?:^|\\D)${CUR}\\s$|${CUR}$`).test(before) ||
      new RegExp(`^${CUR}|^\\s${CUR}(?!\\d)|^\\s${CUR}[\\d.,]+\\s?[%‰]`).test(after);
    const total = TOTAL_WORDS.test(before);
    const money =
      new RegExp(`[.,]\\d{1,${Math.max(1, cfg.minor)}}\\)?-?$`).test(text) ||
      /[.,]\d{3}/.test(text) ||
      nextToCurrency ||
      total;
    if (!money || (!nextToCurrency && counts)) continue;
    const amounts = [readPastedAmount(text, cfg)];
    // `Pos 3 250,00`: thousands set apart, or a number and an amount? A total
    // word or the currency right before it says that it is one, and so does a
    // text that starts with it (`1 234,56 € TTC`).
    if (!total && /\S/.test(before) && !new RegExp(`${CUR}\\s?$`).test(before))
      for (let gap = text.indexOf(" "); gap > 0; gap = text.indexOf(" ", gap + 1))
        amounts.push(readPastedAmount(text.slice(gap + 1), cfg));
    // `-$250.00`: the sign of a number stands before its currency as well.
    const sign = new RegExp(`(?:^|[\\s:(])(-${CUR}\\s?)$`).exec(before);
    // `250,00 € -` at the end of the text: the sign behind it.
    const signBehind = new RegExp(`^\\s?(?:${CUR}\\s?)?-\\s*$`).exec(after);
    // `(250,00 €)`, `($250.00)`: brackets around the amount and its currency
    // alone are a minus, as around the bare number.
    const open = new RegExp(`\\(\\s?(?:-?${CUR}\\s?)?$`).exec(before);
    const close = new RegExp(`^\\s?(?:${CUR}\\s?)?\\)`).exec(after);
    const booked = open && close;
    const read = amounts
      .filter((a) => a !== null)
      .map((a) => (sign || signBehind || booked ? { ...a, negative: true } : a));
    if (read.length === 0) {
      doubt = true;
      continue;
    }
    candidates.push({
      at: at - (booked ? open[0].length : (sign?.[1]!.length ?? 0)),
      end: end + (booked ? close[0].length : (signBehind?.[0].length ?? 0)),
      amounts: read,
      sure:
        read.length === 1 &&
        !read[0]!.ambiguous &&
        (nextToCurrency || ownCents.test(text)) &&
        !PART_WORDS.test(before) &&
        !PART_BEHIND.test(after) &&
        !FOREIGN_BEFORE.test(before) &&
        !FOREIGN_BEHIND.test(after),
    });
  }
  if (sum) {
    // Possibly a sum: the amounts on their own, and what it comes to.
    const choices = distinct([...rankChoices(stripped, candidates, cfg), ...sumChoice(sum.raw, cfg)]);
    return choices.length ? question(choices) : unreadable();
  }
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
    stripped.slice(pick.end)
  )
    .replace(/\s+/g, " ")
    .replace(/\(\s?\)/g, "")
    .replace(/(\()\s|\s(?=\))/g, "$1")
    .replace(/^[\s:=,.;-]+|[\s:=,;-]+$/g, "")
    .trim();
  // `take`: the one amount of the text, where every other number in it says
  // what it is (a date, the number of an invoice) and the note can name them all.
  const numbered = /\d/.test(rest);
  const left = numbered ? quoteNumbers(rest) : quote(rest);
  const taken =
    cfg.pasteBeside === "take" &&
    pick.sure &&
    !doubt &&
    !COUNT.test(rest) &&
    left !== null &&
    !/\d/.test(unnumbered(rest));
  if (candidates.length > 1 || pick.amounts.length > 1 || (numbered && !taken)) {
    const choices = rankChoices(stripped, candidates, cfg);
    return choices.length ? question(choices) : unreadable();
  }
  const raw = signed(pick.amounts[0]!, cfg, notes);
  if (rest) notes.push({ key: "moneyPasteLeftOut", text: left ?? quote(rest) });
  return { raw, notes, joinable: true, refused: null };
}

/** A number of a text that may be the amount, with its readings. */
interface Candidate {
  /** Where it stands in the text, its sign included. */
  at: number;
  end: number;
  amounts: PastedAmount[];
  /** It has one reading, says that it is money and names no part of an amount. */
  sure: boolean;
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
/** What follows a number and makes it another one: `1,5 Mio. €`, `1,5 T€`. */
const SCALE_WORD = new RegExp(
  "^\\s?(?:(?:k|tsd|tausend|[tkm]eur|mio|mill|million(?:en)?|mrd|milliarden?|bn|billion|mn|thousand|crore|lakhs?)(?!\\p{L})" +
    `|[tkm]\\s?(?:${CUR}|€|$))`,
  "iu",
);
/** What follows a number that counts something else: `7,5 %`, `2,5 h`. */
const UNIT =
  /^\s?(?:[%‰]|(?:h|std|stunden?|hrs?|hours?|kwh|kg|g|km|cm|l|stk|stück|pcs?)(?!\p{L})|m(?![\p{L}.]))/iu;
const PART_WORDS =
  /(mwst|ust|steuer|davon|netto|(?<!\p{L})net|vat|tax|rabatt|skonto)[^\p{L}\d]*$/iu;
/** The same right behind the number: `19,00 MwSt`, and what is still to come: `250,00 € zzgl. MwSt.`. */
const PART_BEHIND =
  /^[^\p{L}\d]*(mwst|ust|steuer|netto|net|vat|tax|rabatt|skonto|excl|excluding|exkl|exklusive|zzgl|zuz\p{L}{1,2}glich|plus|(?:before|ohne|ex)\s(?:mwst|ust|steuern?|vat|tax(?:es)?))(?!\p{L})/iu;
/** A count beside an amount, or a price for one: `3 x`, `x 3`, `3 Brezen à`. */
const COUNT = /\d\s?[x×*](?!\p{L})|(?<!\p{L})[x×*]\s?\d|(?<!\p{L})[à@](?!\p{L})/iu;

/** Another currency beside an amount: `250,00 USD`, `£250.00`, `A$250.00`, `sfr 250,00`, `250 dollars`. */
const FOREIGN_SIGN = "\\p{L}{0,3}\\p{Sc}";
/** In capitals any three letters may be a code; in small ones only those that are no word. */
const FOREIGN_WORD = `(?:[A-Z]{3}|(?:${(
  "usd|gbp|chf|sek|nok|dkk|pln|czk|huf|jpy|cny|cad|aud|nzd|eur|kr|fr|sfr|zł|kč|ft|dollars?|pounds?" +
  "|euros?|franken|francs?|kronen|kroner|kronor|krona|pfund|yen|zloty|złoty|forint"
).replace(/\p{L}/gu, (c) => `[${c}${c.toUpperCase()}]`)})\\.?)(?!\\p{L})`;
const FOREIGN_BEHIND = new RegExp(`^\\s?(?:${FOREIGN_SIGN}|${FOREIGN_WORD})`, "u");
const FOREIGN_BEFORE = new RegExp(`(?:\\p{Sc}|(?<!\\p{L})${FOREIGN_WORD})\\s?$`, "u");
/** What carries a number of its own. */
const PAPER =
  "(?:rechnung|rechn|re|rg|invoice|inv|beleg|quittung|receipt|bestellung|auftrag|order|kunde|kd|customer|ref|referenz|reference|vorgang)";
/**
 * A number that says it is no amount: `Rechnung 4711`, `Invoice no. 12`, `#12`,
 * `RE-2026-17`. Without the word number or a `#` it has four digits or parts, so that
 * `Rechnung 3 Karten` stays a count.
 */
const REFERENCE = new RegExp(
  `(?:(?<!\\p{L})(?:${PAPER}(?:s?-?|\\s))?(?:no\\.|nr\\.?|nummer:?|number:?)\\s?#?\\d+` +
    `|#\\s?\\d+|(?<!\\p{L})${PAPER}[.:]?[\\s-]?(?:\\d{4,}|\\d+[/-]\\d))[\\d/-]*(?![.,]?\\d)`,
  "giu",
);

/** A text without its days, bank accounts and references: what still has a digit may be an amount. */
const unnumbered = (text: string) =>
  text
    .replace(DAY_OR_TIME, (d) => (isDay(d) ? " " : d))
    .replace(IBAN_RUN, " ")
    .replace(REFERENCE, " ");

/** A single amount as an answer: both of its readings where it has two (`1,234`). */
function choicesOf(a: PastedAmount, cfg: MoneyConfig): MoneyChoice[] {
  const r = readOperand(a.raw, cfg);
  if (r.kind !== "ok") return [];
  const values = r.ambiguous ? [r.ambiguous.thousands, r.value] : [r.value];
  return values.map((value) => {
    const cents = toMinor(value, cfg.minor).minor;
    const minor = a.negative && cfg.allowNegative ? -cents : cents;
    return {
      raw: r.ambiguous || minor < 0n ? formatAmountRaw(minor, cfg) : a.raw,
      minor: Number(minor),
    };
  });
}

/** What a sum comes to, as an answer; none where the field would not take it. */
function sumChoice(raw: string, cfg: MoneyConfig): MoneyChoice[] {
  const ev = evaluateMoney(raw, cfg);
  return ev.minor === null || ev.verdict !== "valid"
    ? []
    : [{ raw: formatAmountRaw(ev.minor, cfg), minor: ev.minor }];
}

/** Each amount once, at most `MONEY_MAX_CHOICES`; the last one, often a total, stays. */
function distinct(choices: MoneyChoice[]): MoneyChoice[] {
  const once = choices.filter((c, i) => choices.findIndex((x) => x.minor === c.minor) === i);
  return once.length <= MONEY_MAX_CHOICES
    ? once
    : [...once.slice(0, MONEY_MAX_CHOICES - 1), once.at(-1)!];
}

/** The amounts of a text, best first: a total word before it, then the rest in order, parts last. */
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
  const all = scored.flatMap(({ t }) => t.amounts.flatMap((a) => choicesOf(a, cfg)));
  // Of one spaced number every split counts; of several amounts the first ones.
  return found.length === 1 ? distinct(all) : distinct(all).slice(0, MONEY_MAX_CHOICES);
}

/** At most this many chips for one paste question. */
export const MONEY_MAX_CHOICES = 3;

/** A number that ends in cents: a decimal mark and as many digits as the currency has, or fewer. */
const centsPattern = (cfg: MoneyConfig) =>
  new RegExp(`[.,]\\d{1,${Math.max(1, cfg.minor)}}\\)?-?$`);

/**
 * A list of amounts looks like one: every item carries its cents or the
 * currency, or none does, and all write the cents with one mark. `4711; 250,00`
 * is a number and an amount, `15.10 250,00` a day and an amount.
 */
function alike(cells: string[], cfg: MoneyConfig): boolean {
  const marks = cells.map((c) =>
    centsMark(c.replace(currencyPattern(cfg), " ").trim(), cfg),
  );
  const money = cells.filter((c) => holdsMoney(c, cfg)).length;
  return (
    new Set(marks.filter(Boolean)).size < 2 &&
    // `15.10` beside `250 €` in a German text is a day.
    (!marks.includes(cfg.other) || !marks.includes(undefined)) &&
    (money === 0 || money === cells.length)
  );
}

/** A cell with its cents or the currency. */
const holdsMoney = (cell: string, cfg: MoneyConfig) => {
  const bare = cell.replace(currencyPattern(cfg), " ").trim();
  return bare !== cell.trim() || centsPattern(cfg).test(bare);
};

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
  if (gapQuestion(line, cfg)) return null;
  if (line.includes(";")) return read(line.split(";"));
  // `12,50 / 3,20 / 8,90 EUR` is a list a receipt or a mail wrote, never a
  // division: money divided by money means nothing. A slash splits when the
  // line names a currency or when every side carries its cents. A bare
  // `10 / 3` stays an expression, as typed.
  if (line.includes("/")) {
    const parts = line.split("/");
    const named = currencyPattern(cfg).test(line);
    if (named || parts.every((p) => holdsMoney(p, cfg))) {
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
  // All of its cents: `1,5 250,00` is a quantity and an amount.
  const cents = new RegExp(`[.,]\\d{${Math.max(1, cfg.minor)}}\\)?-?$`);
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
    // The one column where every row holds an amount. Two such columns
    // (Betrag and Saldo of a statement) is a guess we do not make.
    const width = Math.max(...rows.map((r) => r.length));
    const hits: string[][] = [];
    for (let i = 0; i < width; i++) {
      const col = rows.map((r) => r[i] ?? "");
      if (col.every((c) => readPastedAmount(c, cfg) !== null)) hits.push(col);
    }
    if (hits.length === 0 && rows.every((r) => cells(r).length === 1))
      hits.push(rows.map((r) => cells(r)[0]!));
    // Beside a column with cents or the currency, whole numbers are no amounts.
    const money = hits.filter((c) => c.some((x) => holdsMoney(x, cfg)));
    const col = money.length === 1 ? money[0]! : hits.length === 1 ? hits[0]! : null;
    const all = col?.map((c) => readPastedAmount(c, cfg)) ?? [];
    if (col && all.every((a) => a !== null)) {
      const amounts = all as PastedAmount[];
      // An invoice number over its amount, or whole numbers in a table that may
      // be anything (`4711 | open`): asked, with the sum as one answer.
      const doubt = !alike(col, cfg) || (money.length === 0 && rows.some((r) => cells(r).length > 1));
      if (doubt && cfg.calculate && col.length <= MONEY_MAX_TERMS)
        return askColumn(col, amounts, cfg);
      column = amounts;
    }
  }

  if (!column || column.length > MONEY_MAX_TERMS || !cfg.calculate) {
    const first = pasteLine(lineOf(rows[0]!), cfg);
    if (rows.length === 1) return first;
    const amountsOf = (n: Normalized) =>
      n.choices ?? (/^\d*$/.test(n.raw) ? [] : sumChoice(n.raw, cfg));
    // `2026-1234` or `4711` over `250,00 €`: the first line is not the amount
    // where another one holds one.
    if (!first.choices && (first.raw === "" || /^\d+$|.[-+*×xX/÷:]/.test(first.raw))) {
      const whole = pasteLine(rows.map(lineOf).join("\t"), cfg);
      const rest = pasteLine(rows.slice(1).map(lineOf).join("\t"), cfg);
      // `3 x` over `250,00` is one calculation in two lines.
      if (/[-+*×xX/÷:]$/.test(first.raw) && whole.raw !== "") return whole;
      const amounts = amountsOf(rest);
      const result = amountsOf(first);
      if (amounts.length > 0) {
        const choices = result.length ? distinct([...amounts, ...result]) : whole.choices;
        if (choices) return { raw: "", notes: [], joinable: false, refused: null, choices };
        // `take`: the amount of the other line, with what it left out.
        if (cfg.pasteBeside === "take" && whole.raw !== "") return whole;
      }
    }
    // `take`: the amount of the first line is not the one amount where another line has its own.
    if (cfg.pasteBeside === "take") {
      const later = rows.slice(1).map(lineOf);
      const others = later.flatMap((line) => amountsOf(pasteLine(line, cfg)));
      // `Tip 10` under it is no amount one can offer, and still a number nobody explains.
      const loose = first.raw !== "" && later.some((line) => /\d/.test(unnumbered(line)));
      if (others.length > 0 || loose) {
        const choices =
          pasteLine(rows.map(lineOf).join("\t"), cfg).choices ??
          distinct([...amountsOf(first), ...others]);
        return { raw: "", notes: [], joinable: false, refused: null, choices };
      }
    }
    first.notes.push({ key: "moneyFirstLineOnly" });
    return first;
  }

  return { ...summed(column, cfg), joinable: true, refused: null };
}

/** The amounts of a column that may be no sum: the only amount first, or the sum first. */
function askColumn(col: string[], amounts: PastedAmount[], cfg: MoneyConfig): Normalized {
  const single = amounts.filter((_, i) => holdsMoney(col[i]!, cfg));
  const own = single.flatMap((a) => choicesOf(a, cfg));
  const total = sumChoice(summed(amounts, cfg).raw, cfg);
  const choices = distinct(single.length === 1 ? [...own, ...total] : [...total, ...own.slice(0, 2)]);
  return choices.length
    ? { raw: "", notes: [], joinable: false, refused: null, choices }
    : { raw: "", notes: [], joinable: false, refused: "moneyUnreadablePaste", quote: quote(col.join(" ")) };
}

/** `a+b+c`, and what was said about it. */
function summed(column: PastedAmount[], cfg: MoneyConfig): { raw: string; notes: MoneyNote[] } {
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
  return { raw, notes };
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

  if (!n.joinable) {
    // Digits typed by the clipboard: the typing rule for decimals holds.
    const rest = a === b ? { raw, caret: a } : deleteFrom(raw, a, b, cfg);
    if (digitsExceed(rest.raw, rest.caret, n.raw, cfg)) return unchanged("moneyThirdDecimal");
    return { ...putDigits(rest.raw, rest.caret, n.raw, cfg), notes: n.notes, refused: null };
  }
  const { left, right } = splitAt(raw, a, b, cfg);
  let mid = n.raw;
  // Without sums there is nothing to put between two amounts.
  if (!cfg.calculate && (isNumChar(left.at(-1)) || isNumChar(right[0])))
    return unchanged("moneyWouldFuse");
  const joinsLeft = isNumChar(left.at(-1)) && isNumChar(mid[0]);
  const joinsRight = isNumChar(right[0]) && isNumChar(mid.at(-1));
  if (joinsLeft) mid = "+" + mid;
  if (joinsRight) mid = mid + "+";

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
  // A field posted with a question open says so (`1.23?`): asked here as `1,234`
  // is, and the text keeps its mark for the field it goes back to.
  const asking = { ...cfg, cuts: new Set<string>() };
  const cut = readCuts(trimmed, asking);
  if (cut !== null)
    return { ...settleMoney(cut, asking), raw: markCuts(cut, asking), notes: [] };
  const minus =
    !cfg.allowNegative && /^[-−–]/.test(trimmed) && /\d/.test(trimmed);
  const p = pasteInto("", 0, 0, minus ? trimmed.slice(1) : text, cfg);
  const settled = settleMoney(minus ? `-${p.raw}` : p.raw, cfg);
  // A lone sign, separator or currency is what is left of no amount.
  const blank = !/[\d\p{L}]/u.test(trimmed.replace(currencyPattern(cfg), ""));
  if (p.raw !== "" || blank) return { ...settled, notes: p.notes };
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

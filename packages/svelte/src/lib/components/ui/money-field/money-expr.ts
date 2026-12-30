// money-expr: the arithmetic of the MoneyField, pure and
// shared with the server.
//
// A money field that calculates: `12,50 + 3,20 + 8,90`, `3 × 4,50`, `10 : 3`.
// The integer-cents rule keeps money in integer cents, so nothing here touches a float:
// every operand is an exact rational { n, d } of bigints, `+ − × ÷` stay
// rational, and only the final result is rounded to the currency's minor
// unit, half away from zero ("kaufmännisch"), and the result says whether it
// was. No eval, no Function constructor, no parseFloat.
//
// RAW vs DISPLAY. The raw value is compact: digits, the two separators `,`
// and `.`, operators exactly as typed (`x`, `*`, `:` …) and an optional
// leading sign. No whitespace. `displayMoney` puts a space on each side of
// every operator, and its position maps skip those display-only spaces, so a
// backspace after `12 + ` deletes the `+` in one keystroke (the separators
// the mask inserts are display-only).
//
// OPERANDS read exactly like a plain de-DE Betrag parser
// for de-DE, generalised to the locale's decimal separator: both `,` and `.`
// present → the LAST one is the decimal separator; only the locale's decimal
// separator → it is the decimal separator; only the other one → grouping when
// the whole operand is shaped like thousands groups (`1.234`, `1.234.567`),
// otherwise a decimal separator (`12.50`). Two deliberate differences:
//  - Groups are strict: one to three digits that do not start with a zero, then
//    exactly three each. Whatever else has a grouping mark is no amount and is
//    never read (`0.250`, `1.2,50`), because each such text has two readings.
//  - A third decimal is not truncated but kept exactly, and the rounding is
//    stated (a typed one never gets that far; `typeInto` refuses it).
// An edit inside a grouped amount sets its groups anew (`regroup`), so the
// field never shows `1.24,50`: it shows the amount it reads.

import { minorDigits } from "../../../engines/money/format.js";

// ── Configuration ─────────────────────────────────────────────────────────

export interface MoneyOptions {
  /** BCP 47 locale. Default `de-DE`. */
  locale?: string;
  /** ISO 4217 code. Default `EUR`. */
  currency?: string;
  /** Default false: the sign is the field's accent glyph, not a character. */
  allowNegative?: boolean;
  /** Expressions on/off. Default true. */
  calculate?: boolean;
  /** Lower bound in minor units, inclusive. */
  min?: number;
  /** Upper bound in minor units, inclusive. Never above `MONEY_CEILING`. */
  max?: number;
  /** What a paste with other numbers beside its one amount does. Default `ask`. */
  pasteBeside?: MoneyPasteBeside;
}

/**
 * A paste with other numbers beside its one amount (`Invoice 4711 250.00`):
 * `ask` takes nothing and offers the amount, `take` takes it and says what it
 * left out. A text with two readings is asked about either way.
 */
export type MoneyPasteBeside = "ask" | "take";
/**
 * A grouped amount cut by a deletion (`1,234.00` without its last four
 * characters): `digits` keeps the digits and sets the groups anew (`123`),
 * `ask` leaves the text (`1,23`) and offers both readings.
 */
export type MoneyGroupCut = "digits" | "ask";

/**
 * The largest amount a MoneyField produces, in minor units. Money columns are
 * `bigint`, but the field hands cents to the page as a JS number,
 * so the ceiling is the largest integer a number holds exactly. A result
 * above it is `invalid` (`moneyAboveMax`), never a silently wrong number.
 */
export const MONEY_CEILING = Number.MAX_SAFE_INTEGER;

/** Longest raw value the field accepts (a column paste of 30 amounts fits). */
export const MONEY_MAX_RAW = 400;

export interface MoneyConfig {
  locale: string;
  currency: string;
  /** The locale's decimal separator, `,` or `.`. */
  decimal: "," | ".";
  /** The other one of `,` and `.`: grouping, or a decimal point in a foreign-style operand. */
  other: "," | ".";
  /** The locale also groups in lakhs (`1,23,456`). */
  lakh?: boolean;
  /** Minor-unit exponent of the currency (EUR 2). */
  minor: number;
  /** The currency's symbol in this locale (`€`, `$`, `CHF`). */
  symbol: string;
  allowNegative: boolean;
  calculate: boolean;
  min: number | null;
  max: number;
  pasteBeside?: MoneyPasteBeside;
  /** What a deletion inside a group does (`deleteAsking`). Default `digits`. */
  groupCut?: MoneyGroupCut;
  /**
   * The operands a deletion has cut inside a group, in the life of the field: an
   * undo brings the question back with its text, and so does a marked text
   * (`readCuts`), whatever `groupCut` says by then.
   */
  cuts?: Set<string>;
  /** What was in `cuts` until somebody typed or pasted the same text anew. An undo puts it back (`recallCuts`). */
  retyped?: Set<string>;
}

const configCache = new Map<string, MoneyConfig>();

export function moneyConfig(o: MoneyOptions = {}): MoneyConfig {
  const locale = o.locale ?? "de-DE";
  const currency = o.currency ?? "EUR";
  const key = `${locale}|${currency}`;
  let base = configCache.get(key);
  if (!base) {
    const dec = new Intl.NumberFormat(locale)
      .formatToParts(1.5)
      .find((p) => p.type === "decimal")?.value;
    const decimal = dec === "," ? "," : ".";
    const symbol =
      new Intl.NumberFormat(locale, { style: "currency", currency })
        .formatToParts(1)
        .find((p) => p.type === "currency")?.value ?? currency;
    base = {
      locale,
      currency,
      decimal,
      other: decimal === "," ? "." : ",",
      lakh:
        new Intl.NumberFormat(locale)
          .formatToParts(100000)
          .filter((p) => p.type === "integer").length > 2,
      minor: minorDigits(currency, locale),
      symbol,
      allowNegative: false,
      calculate: true,
      min: null,
      max: MONEY_CEILING,
    };
    configCache.set(key, base);
  }
  return {
    ...base,
    allowNegative: o.allowNegative ?? false,
    calculate: o.calculate ?? true,
    min: o.min ?? null,
    max: Math.min(o.max ?? MONEY_CEILING, MONEY_CEILING),
    pasteBeside: o.pasteBeside ?? "ask",
  };
}

// ── Characters ────────────────────────────────────────────────────────────

export type MoneyOp = "+" | "-" | "*" | "/";

/** Every character that is an operator, and what it means. */
export const OPERATORS: Readonly<Record<string, MoneyOp>> = {
  "+": "+",
  "-": "-",
  "−": "-", // − MINUS SIGN
  "–": "-", // – EN DASH
  "—": "-", // — EM DASH
  "‐": "-", // ‐ HYPHEN
  "‑": "-", // ‑ NON-BREAKING HYPHEN
  "*": "*",
  "×": "*", // ×
  x: "*",
  X: "*",
  "/": "/",
  "÷": "/", // ÷
  ":": "/",
};

/** The glyph each operator is written with in a sentence ("Aus 3 × 4,50 gerechnet"). */
export const OP_GLYPH: Readonly<Record<MoneyOp, string>> = {
  "+": "+",
  "-": "−",
  "*": "×",
  "/": ":",
};

export const isOp = (c: string | undefined): boolean =>
  c !== undefined && c in OPERATORS;
const isLetterOp = (c: string) => c === "x" || c === "X";
export const isMinus = (c: string | undefined): boolean =>
  c !== undefined && OPERATORS[c] === "-";
const isDigit = (c: string | undefined) =>
  c !== undefined && c >= "0" && c <= "9";
const isSep = (c: string | undefined) => c === "," || c === ".";
const isNumChar = (c: string | undefined) => isDigit(c) || isSep(c);

// ── Exact rationals ───────────────────────────────────────────────────────

export interface Rational {
  n: bigint;
  /** Always > 0. */
  d: bigint;
}

const abs = (a: bigint) => (a < 0n ? -a : a);
function gcd(a: bigint, b: bigint): bigint {
  a = abs(a);
  b = abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1n;
}
function norm(n: bigint, d: bigint): Rational {
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}
const add = (a: Rational, b: Rational) =>
  norm(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a: Rational, b: Rational) =>
  norm(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a: Rational, b: Rational) => norm(a.n * b.n, a.d * b.d);
/** Caller checks `b.n !== 0n`. */
const div = (a: Rational, b: Rational) => norm(a.n * b.d, a.d * b.n);

/**
 * Round a rational to integer minor units, half away from zero.
 * `rounded` is true when anything was lost.
 */
export function toMinor(
  r: Rational,
  minor: number,
): { minor: bigint; rounded: boolean } {
  const scaled = abs(r.n) * 10n ** BigInt(minor);
  let q = scaled / r.d;
  const rem = scaled % r.d;
  if (rem * 2n >= r.d) q += 1n;
  return { minor: r.n < 0n ? -q : q, rounded: rem !== 0n };
}

// ── Operands ──────────────────────────────────────────────────────────────

/** `1.234`, `12.345.678`: whole thousands groups, never starting with a zero. */
export function isGrouped(s: string, mark: string, cfg: MoneyConfig): boolean {
  const m = `\\${mark}`;
  return (
    new RegExp(`^[1-9]\\d{0,2}(${m}\\d{3})+$`).test(s) ||
    (!!cfg.lakh &&
      new RegExp(`^[1-9]\\d?(${m}\\d{2})*${m}\\d{3}$`).test(s))
  );
}

export type OperandRead =
  | { kind: "empty" }
  /** A lone separator (`,`), or a thousands group still being typed (`1.234.5`). */
  | { kind: "partial" }
  | { kind: "bad" }
  | {
      kind: "ok";
      value: Rational;
      /** Digits after the decimal separator (0 without one). */
      decimals: number;
      /** The integer digits without grouping ("" for `,5`), and the decimal digits. */
      whole: string;
      frac: string;
      /** Ends in a separator (`12,`): reads as 12, but is not at rest. */
      trailingSep: boolean;
      /**
       * `1,234` in de-DE (`1.234` in en): English thousands, or a German number
       * with three decimals? Money never follows a heuristic: `value` is the
       * decimal reading, `thousands` the other one, and the field asks.
       */
      ambiguous: { thousands: Rational } | null;
    };

/**
 * Read one operand (digits and separators only) in the locale's conventions.
 * de-DE is byte-for-byte `parseBetragCents` for every operand it reads with at
 * most two decimals (money-expr.test.ts holds the parity).
 */
export function readOperand(s: string, cfg: MoneyConfig): OperandRead {
  if (!s) return { kind: "empty" };
  if (!/^[\d.,]+$/.test(s)) return { kind: "bad" };
  if (!/\d/.test(s)) return { kind: "partial" };
  const { decimal: dec, other } = cfg;
  const lastDec = s.lastIndexOf(dec);
  const lastOther = s.lastIndexOf(other);

  let whole: string;
  let frac: string;
  let decimalSep: string | null = null;
  if (lastDec >= 0 && lastOther >= 0) {
    // Both present: the last one is the decimal separator, the other groups.
    const at = Math.max(lastDec, lastOther);
    decimalSep = s[at]!;
    const mark = decimalSep === dec ? other : dec;
    whole = s.slice(0, at);
    frac = s.slice(at + 1);
    if (!isGrouped(whole, mark, cfg)) return { kind: "bad" };
    whole = whole.replaceAll(mark, "");
  } else if (lastDec >= 0) {
    const parts = s.split(dec);
    if (parts.length > 2) return { kind: "bad" };
    decimalSep = dec;
    [whole, frac] = [parts[0]!, parts[1]!];
  } else if (lastOther >= 0) {
    if (isGrouped(s, other, cfg)) {
      whole = s.replaceAll(other, "");
      frac = "";
    } else {
      const parts = s.split(other);
      if (parts.length > 2) {
        // `1.234.5` on its way to `1.234.567`: a thousands grouping that is
        // not finished yet. Anything else with two dots is not a number.
        const growing = new RegExp(
          `^[1-9]\\d{0,2}(\\${other}\\d{3})+\\${other}\\d{0,2}$`,
        );
        return growing.test(s) ? { kind: "partial" } : { kind: "bad" };
      }
      decimalSep = other;
      [whole, frac] = [parts[0]!, parts[1]!];
      // `0.250` is a quarter, a slip or 250; `01.09` is a day more often than
      // an amount. Money is never guessed: neither is read.
      if (/^0\d/.test(whole) || (/^0?$/.test(whole) && frac.length === 3))
        return { kind: "bad" };
    }
  } else {
    whole = s;
    frac = "";
  }

  const digits = (whole || "0") + frac;
  const value = norm(BigInt(digits), 10n ** BigInt(frac.length));
  const trailingSep = decimalSep !== null && frac === "";
  let ambiguous: { thousands: Rational } | null = null;
  if (
    decimalSep === dec &&
    lastOther < 0 &&
    frac.length === 3 &&
    cfg.minor < 3 &&
    // A leading zero group is never an English thousands grouping (0,005 is a
    // rounding, not 5,00 €).
    /^[1-9]\d{0,2}$/.test(whole)
  ) {
    ambiguous = { thousands: norm(BigInt(whole + frac), 1n) };
  }
  return {
    kind: "ok",
    value,
    decimals: frac.length,
    whole,
    frac,
    trailingSep,
    ambiguous,
  };
}

// ── Tokens ────────────────────────────────────────────────────────────────

export interface Operand {
  text: string;
  /** Raw index of the first char. */
  start: number;
  /** Raw index after the last char. */
  end: number;
}

export interface Tokens {
  /** A leading minus (the sign of the first operand). */
  sign: boolean;
  /** One more than `ops`; an operand may be empty (`12+` → ["12", ""]). */
  operands: Operand[];
  ops: { char: string; op: MoneyOp; at: number }[];
  /** Chars that are neither number, operator nor sign (no-JS text, a bug). */
  foreign: boolean;
}

export function tokenize(raw: string): Tokens {
  const out: Tokens = { sign: false, operands: [], ops: [], foreign: false };
  let i = 0;
  if (isMinus(raw[0])) {
    out.sign = true;
    i = 1;
  }
  let start = i;
  for (; i <= raw.length; i++) {
    const c = raw[i];
    if (i === raw.length || isOp(c)) {
      out.operands.push({ text: raw.slice(start, i), start, end: i });
      if (i < raw.length) out.ops.push({ char: c!, op: OPERATORS[c!]!, at: i });
      start = i + 1;
    } else if (!isNumChar(c)) {
      out.foreign = true;
    }
  }
  return out;
}

// ── Evaluation ────────────────────────────────────────────────────────────

export type MoneyVerdict =
  | "empty"
  | "partial"
  | "valid"
  | "invalid"
  | "malformed";

export type MoneyIssue =
  | { key: "moneyDivZero" }
  | { key: "moneyNegative" }
  | { key: "moneyBelowMin"; min: number }
  | { key: "moneyAboveMax"; max: number }
  /** Above what the field can hold at all (no `max` was set). */
  | { key: "moneyTooBig" }
  | { key: "moneyUnreadable"; text: string }
  | { key: "moneyStartOp" };

export interface MoneyAmbiguity {
  /** Raw range of the operand in question. */
  start: number;
  end: number;
  /** Both readings, in minor units, and as the raw text that replaces the range. */
  thousands: { minor: number; raw: string };
  decimal: { minor: number; raw: string; rounded: boolean };
}

export interface MoneyEval {
  verdict: MoneyVerdict;
  /**
   * The result in minor units whenever there is one to show: for a valid
   * value, and for a value that is only partial because of what is still
   * being typed (`12,50 +` → 1250, the live sum). null otherwise.
   */
  minor: number | null;
  /** The result lost digits below the minor unit ("Auf den Cent gerundet."). */
  rounded: boolean;
  /** Non-empty operands. */
  terms: number;
  /** At least one operator between two operands: the field is calculating. */
  expression: boolean;
  /** Why the verdict is invalid / malformed (and `moneyStartOp` for a partial). */
  issue: MoneyIssue | null;
  ambiguous: MoneyAmbiguity | null;
  /** A pause may reveal a problem only here. */
  atRest: boolean;
}

/** Ends in a number. */
export function moneyAtRest(raw: string): boolean {
  return isDigit(raw[raw.length - 1]);
}

const EMPTY: MoneyEval = {
  verdict: "empty",
  minor: null,
  rounded: false,
  terms: 0,
  expression: false,
  issue: null,
  ambiguous: null,
  atRest: false,
};

/**
 * Judge a raw value. Pure and total: anything in, a verdict out.
 *
 * `partial` covers what typing can still finish: a trailing operator, a
 * trailing or lone separator, an unfinished thousands group, an empty operand
 * left by a deletion, a leading operator, an ambiguous operand awaiting its
 * answer. A definitive problem (division by zero, a negative result where
 * only positive amounts go, out of bounds, an operand no reading accepts)
 * is `invalid` even mid-expression; the timing machine keeps it quiet until
 * the value is at rest or left.
 */
export function evaluateMoney(raw: string, cfg: MoneyConfig): MoneyEval {
  if (raw === "") return EMPTY;
  const atRest = moneyAtRest(raw);
  const t = tokenize(raw);
  if (t.foreign) {
    return {
      ...EMPTY,
      verdict: "malformed",
      issue: { key: "moneyUnreadable", text: raw },
      atRest,
    };
  }

  let partial = false;
  let unfinished = false;
  let bad = false;
  let issue: MoneyIssue | null = null;
  let ambiguous: MoneyAmbiguity | null = null;
  const values: (Rational | null)[] = [];
  const last = t.operands.length - 1;

  t.operands.forEach((o, i) => {
    let r = readOperand(o.text, cfg);
    // `1.23`, cut out of 1.234,00: its digits are 123, and it reads as 1,23.
    if (r.kind === "ok" && cfg.cuts?.has(o.text) && isCut(o.text, cfg))
      r = { ...r, ambiguous: { thousands: norm(BigInt(r.whole + r.frac), 1n) } };
    if (r.kind === "empty") {
      partial = true; // `12+`, `12++3` after a deletion, `+3`
      values.push(null);
    } else if (r.kind === "partial") {
      // `1.234.5` (a group still being typed) or a lone `,`: no honest
      // number yet, so no live sum either. If it is still like that on
      // leave, the line needs a sentence: the issue names the operand.
      unfinished = true;
      issue ??= { key: "moneyUnreadable", text: o.text };
      values.push(null);
    } else if (r.kind === "bad") {
      bad = true;
      if (issue?.key !== "moneyUnreadable")
        issue = { key: "moneyUnreadable", text: o.text };
      values.push(null);
    } else {
      if (r.trailingSep && i === last) partial = true;
      if (r.ambiguous && !ambiguous) {
        partial = true;
        const dec = toMinor(r.value, cfg.minor);
        const th = toMinor(r.ambiguous.thousands, cfg.minor);
        ambiguous = {
          start: o.start,
          end: o.end,
          thousands: {
            minor: Number(th.minor),
            raw: formatAmountRaw(th.minor, cfg),
          },
          decimal: {
            minor: Number(dec.minor),
            raw: formatAmountRaw(dec.minor, cfg),
            rounded: dec.rounded,
          },
        };
      }
      values.push(r.value);
    }
  });
  if (t.operands[0]!.text === "" && t.ops.length > 0) {
    issue ??= { key: "moneyStartOp" };
  }

  const terms = values.filter((v) => v !== null).length;
  const expression = t.operands.filter((o) => o.text !== "").length > 1;
  const base = { terms, expression, ambiguous, atRest };

  if (bad) {
    return { ...base, verdict: "invalid", minor: null, rounded: false, issue };
  }
  // An unfinished operand or an unanswered question: nothing to add up yet.
  if (unfinished || ambiguous || terms === 0) {
    return { ...base, verdict: "partial", minor: null, rounded: false, issue };
  }

  // What is already there counts: drop empty operands together with the
  // operator before them (the one after, for a leading gap), which is exactly
  // what settle does.
  const items: { v: Rational; op: MoneyOp }[] = [];
  let pendingOp: MoneyOp = "+";
  values.forEach((v, i) => {
    if (v !== null) {
      items.push({ v, op: items.length === 0 ? "+" : pendingOp });
    }
    if (i < t.ops.length && (v !== null || items.length > 0))
      pendingOp = t.ops[i]!.op;
  });
  if (t.sign) items[0]!.v = { n: -items[0]!.v.n, d: items[0]!.v.d };

  const result = combine(items);
  if (result === null) {
    return {
      ...base,
      verdict: "invalid",
      minor: null,
      rounded: false,
      issue: { key: "moneyDivZero" },
    };
  }
  const { minor: m, rounded } = toMinor(result, cfg.minor);
  const inRange = abs(m) <= BigInt(MONEY_CEILING);
  const minor = inRange ? Number(m) : null;

  let verdict: MoneyVerdict = partial ? "partial" : "valid";
  if (m < 0n && !cfg.allowNegative) {
    verdict = "invalid";
    issue = { key: "moneyNegative" };
  } else if (!inRange || m > BigInt(cfg.max)) {
    verdict = "invalid";
    issue =
      cfg.max >= MONEY_CEILING ? { key: "moneyTooBig" } : { key: "moneyAboveMax", max: cfg.max };
  } else if (cfg.min !== null && m < BigInt(cfg.min)) {
    verdict = "invalid";
    issue = { key: "moneyBelowMin", min: cfg.min };
  }
  return { ...base, verdict, minor, rounded, issue };
}

/** `×` and `:` bind before `+` and `−`. null on a division by zero. */
function combine(items: { v: Rational; op: MoneyOp }[]): Rational | null {
  let sum: Rational = { n: 0n, d: 1n };
  let term: Rational | null = null;
  let termSign: "+" | "-" = "+";
  for (const { v, op } of items) {
    if (term === null) {
      term = v;
    } else if (op === "*") {
      term = mul(term, v);
    } else if (op === "/") {
      if (v.n === 0n) return null;
      term = div(term, v);
    } else {
      sum = termSign === "+" ? add(sum, term) : sub(sum, term);
      term = v;
      termSign = op;
    }
  }
  if (term !== null) sum = termSign === "+" ? add(sum, term) : sub(sum, term);
  return sum;
}

// ── Formatting ────────────────────────────────────────────────────────────

/**
 * Minor units as the raw text the field holds after settling: the locale's
 * decimal separator, the other separator as grouping (de-DE `1.234,50`,
 * en `1,234.50`), an ASCII `-` for a negative. Exact: bigint all the way, no
 * division of a float by 100.
 */
export function formatAmountRaw(
  minor: bigint | number,
  cfg: MoneyConfig,
): string {
  let m = BigInt(minor);
  const negative = m < 0n;
  if (negative) m = -m;
  const unit = 10n ** BigInt(cfg.minor);
  const whole = (m / unit)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, cfg.other);
  const frac =
    cfg.minor > 0
      ? cfg.decimal + (m % unit).toString().padStart(cfg.minor, "0")
      : "";
  return (negative ? "-" : "") + whole + frac;
}

/**
 * The working as a sentence shows it: operands as typed, operators as
 * `+ − × :` with a space on each side, a leading sign as `−`.
 * `12,50+3,20x2` → `12,50 + 3,20 × 2`.
 */
export function prettyExpression(raw: string, cfg?: MoneyConfig): string {
  const t = tokenize(raw);
  let out = t.sign ? "−" : "";
  t.operands.forEach((o, i) => {
    // With a config, a term of a sum reads as the result beside it does
    // (thousands grouped, two decimals: „123.456,78 + 250,50"); the factors
    // of a × or : stay as typed, a count among them.
    const prev = t.ops[i - 1]?.op;
    const next = t.ops[i]?.op;
    const term = (op: MoneyOp | undefined) => op !== "*" && op !== "/";
    const amount = cfg && term(prev) && term(next) ? evaluateMoney(o.text, cfg) : null;
    let shown = o.text;
    if (amount && amount.verdict === "valid" && amount.minor !== null && !amount.expression) {
      shown = formatAmountRaw(amount.minor, cfg!);
      // A whole amount typed without cents stays whole („2 + 3"), grouped.
      if (!o.text.includes(cfg!.decimal) && cfg!.minor > 0)
        shown = shown.slice(0, -(cfg!.minor + cfg!.decimal.length));
    }
    out += shown;
    const op = t.ops[i];
    if (op) out += ` ${OP_GLYPH[op.op]} `;
  });
  return out.trim();
}

// ── Display (the text the input shows) and the caret maps ────────────────

export interface MoneyDisplay {
  text: string;
  /** Raw caret index → display caret index. */
  toDisplay: (rawIdx: number) => number;
  /** Display caret index → raw caret index. `toRaw(toDisplay(i)) === i`. */
  toRaw: (dispIdx: number) => number;
}

/**
 * `glyphs: 'typed'` (default, display keeps what was typed) or `'math'` (`*` shows as `×`, `/` as `:`, `-` as `−`). The sign
 * of a negative amount is the true minus in both. Either way,
 * one raw char is one display char, so the maps are the same.
 */
export function displayMoney(
  raw: string,
  o: { glyphs?: "typed" | "math" } = {},
): MoneyDisplay {
  const math = o.glyphs === "math";
  // start[i]: display index where raw char i's caret slot begins.
  // glyphAt[i]: display index of raw char i's own glyph.
  const start: number[] = [];
  const glyphAt: number[] = [];
  let text = "";
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i]!;
    const binary = isOp(c) && i > 0;
    start.push(text.length);
    if (binary) text += " ";
    glyphAt.push(text.length);
    text +=
      (math && isOp(c)) || (i === 0 && isMinus(c))
        ? OP_GLYPH[OPERATORS[c]!]
        : c;
    if (binary) text += " ";
  }
  start.push(text.length);
  return {
    text,
    toDisplay: (i) => start[Math.max(0, Math.min(i, raw.length))]!,
    toRaw: (d) => {
      let n = 0;
      while (n < raw.length && glyphAt[n]! < d) n++;
      return n;
    },
  };
}

// ── Typing (one grapheme at the caret) ────────────────────────────────────

export type MoneyRefusalKey =
  | "moneyLetters"
  | "moneyDigitsOnly"
  | "moneyThirdDecimal"
  | "moneyOneSeparator"
  /** A space typed inside a number (`12 50`): never read as a thousands group. */
  | "moneySpaceInside"
  | "moneyNoMinus"
  | "moneyStartOp"
  | "moneyEuroThere"
  | "moneyTooLong"
  /** A fourth digit after a thousands dot (`1.234` then `5`). */
  | "moneyGroupOfThree"
  /** A paste with no amount in it (text without digits). */
  | "moneyNoAmount"
  /** A paste with digits but no amount we can read (an IBAN, `12 50`). */
  | "moneyUnreadablePaste"
  /** An amount pasted beside a number where the field does not calculate (`12` and `250,00`). */
  | "moneyWouldFuse";

export interface MoneyRefusal {
  key: MoneyRefusalKey;
  /** The refused character, for the glyph pop. */
  glyph: string;
  /** The glyph the sentence names, when it differs from the typed one (`12,5.` names the comma). */
  say?: string;
  /** What the sentence quotes (`moneyUnreadablePaste`). */
  quote?: string;
}

export type MoneyEdit =
  | {
      raw: string;
      caret: number;
      refused: null;
      /**
       * Raw index of an operator the edit made on its own (a comma typed
       * before an amount that has its decimals: `3,` becomes `3,+`). The
       * mask remembers it, so the person's own `+` right after finishing the
       * amount steps over it instead of making an empty slot.
       */
      autoOp?: number;
    }
  | { raw: string; caret: number; refused: MoneyRefusal };

/** Does this operand hold more than the field can count in minor units? */
export function operandTooLong(op: string, cfg: MoneyConfig): boolean {
  const dec = op.lastIndexOf(cfg.decimal);
  const intPart = (dec >= 0 ? op.slice(0, dec) : op).replace(/\D/g, "");
  if (intPart === "") return false;
  return BigInt(intPart) * 10n ** BigInt(cfg.minor) > BigInt(MONEY_CEILING);
}

/** Symbols that mean "the currency", refused with a smile rather than as letters. */
function isCurrencyGlyph(c: string, cfg: MoneyConfig): boolean {
  return c === cfg.symbol;
}

/** The operand (number chars) around raw index `at`: [from, to). */
function operandBounds(raw: string, at: number): [number, number] {
  let from = at;
  while (from > 0 && isNumChar(raw[from - 1])) from--;
  let to = at;
  while (to < raw.length && isNumChar(raw[to])) to++;
  return [from, to];
}

/**
 * "As today" (`capAmountDecimals`): does this operand carry more
 * decimals than the currency has? The decimal separator is read the way the
 * parsers read it, so a thousands grouping (`1.234`) is never mistaken for
 * three decimals.
 */
export function exceedsDecimals(op: string, cfg: MoneyConfig): boolean {
  const lastDec = op.lastIndexOf(cfg.decimal);
  const lastOther = op.lastIndexOf(cfg.other);
  let at: number;
  if (lastDec >= 0 && lastOther >= 0) at = Math.max(lastDec, lastOther);
  else if (lastDec >= 0) at = lastDec;
  else if (lastOther >= 0) {
    if (isGrouped(op, cfg.other, cfg)) return false;
    at = lastOther;
  } else return false;
  return op.length - at - 1 > cfg.minor;
}

// ── Groups after an edit ──────────────────────────────────────────────────

/** The mark an operand groups its thousands with (finished or still growing), null without one. */
function groupMark(op: string, cfg: MoneyConfig): string | null {
  const { decimal, other } = cfg;
  const at = Math.max(op.lastIndexOf(decimal), op.lastIndexOf(other));
  if (at < 0) return null;
  const last = op[at]!;
  const mark = last === decimal ? other : decimal;
  if (op.includes(mark))
    return isGrouped(op.slice(0, at), mark, cfg) ? mark : null;
  return last === other &&
    (isGrouped(op, other, cfg) || readOperand(op, cfg).kind === "partial")
    ? other
    : null;
}

/**
 * An amount's digits with their groups set anew, the way a settled amount has
 * them (`formatAmountRaw`).
 * `left` and `right` stand on either side of the caret and hold digits and at
 * most one decimal separator.
 */
function regroup(
  left: string,
  right: string,
  cfg: MoneyConfig,
): { text: string; caret: number } {
  const all = left + right;
  const [whole = "", frac] = all.split(cfg.decimal);
  // Nothing is grouped from a zero on, or the groups would not be read.
  const groups = whole.startsWith("0")
    ? whole
    : whole.replace(/\B(?=(\d{3})+(?!\d))/g, cfg.other);
  const text = groups + (frac === undefined ? "" : cfg.decimal + frac);
  let caret = 0;
  for (let n = 0; n < left.length; caret++) if (text[caret] !== cfg.other) n++;
  return { text, caret };
}

/** The digits and the decimal separator of a piece of an operand grouped with `mark`. */
const bare = (piece: string, mark: string | null, cfg: MoneyConfig) =>
  mark === null
    ? piece
    : piece.replaceAll(mark, "").replace(/[.,]/g, cfg.decimal);

/** Set the groups of the operand at `caret`, marked with `mark`, anew where they are no whole groups. */
function refit(
  raw: string,
  caret: number,
  mark: string,
  cfg: MoneyConfig,
): { raw: string; caret: number } {
  const [from, to] = operandBounds(raw, caret);
  const op = raw.slice(from, to);
  const at = op.lastIndexOf(mark === cfg.other ? cfg.decimal : cfg.other);
  if (isGrouped(at < 0 ? op : op.slice(0, at), mark, cfg) || readOperand(op, cfg).kind === "partial")
    return { raw, caret };
  const r = regroup(
    bare(raw.slice(from, caret), mark, cfg),
    bare(raw.slice(caret, to), mark, cfg),
    cfg,
  );
  return { raw: raw.slice(0, from) + r.text + raw.slice(to), caret: from + r.caret };
}

/** Put digits in at `at`. A grouped amount gets its groups anew; any other text stays as it is. */
export function putDigits(
  raw: string,
  at: number,
  digits: string,
  cfg: MoneyConfig,
): { raw: string; caret: number } {
  const [from, to] = operandBounds(raw, at);
  const mark = groupMark(raw.slice(from, to), cfg);
  const next = {
    raw: raw.slice(0, at) + digits + raw.slice(at),
    caret: at + digits.length,
  };
  return mark === null ? next : refit(next.raw, next.caret, mark, cfg);
}

/** Whether digits put in at `at` would be decimals too many, or run on behind a whole last group. */
export function digitsExceed(
  raw: string,
  at: number,
  digits: string,
  cfg: MoneyConfig,
): boolean {
  const [from, to] = operandBounds(raw, at);
  // Inside `1.234` they move the groups; behind it, `1.2345` may be meant as decimals.
  if (at < to && isGrouped(raw.slice(from, to), cfg.other, cfg)) return false;
  return exceedsDecimals(raw.slice(from, at) + digits + raw.slice(at, to), cfg);
}

/**
 * What stands on either side of raw[a..b) once something of its own goes in
 * there. A grouped amount that is cut in two keeps its digits: `1.23|4,50` is
 * `123` and `4,50`, never 1,23.
 */
export function splitAt(
  raw: string,
  a: number,
  b: number,
  cfg: MoneyConfig,
): { left: string; right: string } {
  let left = raw.slice(0, a);
  let right = raw.slice(b);
  const [from, endOfLeft] = operandBounds(raw, a);
  const [startOfRight, to] = operandBounds(raw, b);
  const markLeft = groupMark(raw.slice(from, endOfLeft), cfg);
  const markRight = groupMark(raw.slice(startOfRight, to), cfg);
  if (markLeft !== null && from < a && a < endOfLeft)
    left =
      raw.slice(0, from) +
      regroup(bare(raw.slice(from, a), markLeft, cfg), "", cfg).text;
  if (markRight !== null && startOfRight < b && b < to)
    right = regroup("", bare(raw.slice(b, to), markRight, cfg), cfg).text + raw.slice(to);
  return { left, right };
}

/**
 * A key inside a grouped amount means what it means in the same amount without
 * its groups: it is typed there, and the groups are set anew. So `321+` in front
 * of `1.234,50` adds 321, and a deleted comma can be typed again.
 */
function typeIntoGrouped(
  raw: string,
  at: number,
  ch: string,
  cfg: MoneyConfig,
): MoneyEdit {
  const [from, to] = operandBounds(raw, at);
  // Without whole groups it is a cut one (`1.2`), and its mark is the grouping one.
  const mark = groupMark(raw.slice(from, to), cfg) ?? cfg.other;
  const left = bare(raw.slice(from, at), mark, cfg);
  const right = bare(raw.slice(at, to), mark, cfg);
  const tail = raw.slice(to);
  const r = typeInto(raw.slice(0, from) + left + right + tail, from + left.length, ch, cfg);
  if (r.refused) return { raw, caret: at, refused: r.refused };
  const mid = r.raw.slice(from, r.raw.length - tail.length);
  const text = mid.replace(/[\d.,]+/g, (op) => regroup(op, "", cfg).text);
  /** Where the index `i` of the ungrouped text is now. */
  const now = (i: number) => {
    let to = 0;
    for (let n = 0; n < i - from; to++) if (text[to] !== cfg.other) n++;
    return from + to;
  };
  return {
    raw: raw.slice(0, from) + text + tail,
    caret: now(r.caret),
    refused: null,
    ...(r.autoOp === undefined ? {} : { autoOp: now(r.autoOp) }),
  };
}

/**
 * What is left once raw[from..to) is gone. A grouping mark stays one: `1.234`
 * without its last digit is `123`, never `1.23`, and `1.234,50` without its 3 is
 * `124,50`. Taking out a mark alone takes them all out (`1234567,50`).
 */
export function deleteFrom(
  raw: string,
  from: number,
  to: number,
  cfg: MoneyConfig,
): { raw: string; caret: number } {
  const plain = { raw: raw.slice(0, from) + raw.slice(to), caret: from };
  // One operand, or the two that meet where an operator goes.
  const [start, endOfLeft] = operandBounds(raw, from);
  const [startOfRight, end] = operandBounds(raw, to);
  const markLeft = groupMark(raw.slice(start, endOfLeft), cfg);
  const markRight = groupMark(raw.slice(startOfRight, end), cfg);
  if (markLeft === null && markRight === null) return plain;
  const now = raw.slice(start, from) + raw.slice(to, end);
  const [whole = ""] = now.split(cfg.decimal);
  if (
    markLeft !== cfg.decimal &&
    markRight !== cfg.decimal &&
    (!whole.includes(cfg.other) || isGrouped(whole, cfg.other, cfg))
  )
    return plain;
  const left = bare(raw.slice(start, from), markLeft, cfg);
  const right = bare(raw.slice(to, end), markRight, cfg);
  const digits = left + right;
  // `12.50` beside `1.234`: two amounts, and `acceptDelete` keeps them apart.
  if (digits.includes(cfg.other) || digits.split(cfg.decimal).length > 2)
    return plain;
  const onlyMarks = [...raw.slice(from, to)].every((c) => c === markLeft);
  const r = onlyMarks
    ? { text: digits, caret: left.length }
    : regroup(left, right, cfg);
  return { raw: raw.slice(0, start) + r.text + raw.slice(end), caret: start + r.caret };
}

/** `1.23`: a grouping mark without its three digits, which would read as a decimal one. */
function isCut(op: string, cfg: MoneyConfig): boolean {
  if (!op.includes(cfg.other) || op.includes(cfg.decimal) || isGrouped(op, cfg.other, cfg))
    return false;
  const r = readOperand(op, cfg);
  return r.kind === "ok" && r.decimals > 0 && r.decimals <= cfg.minor;
}

/**
 * Behind an operand cut inside a group, wherever its text leaves the field with
 * the question still open (the bound text, a post): `1.23?`. The doubt goes with
 * the text, so nobody who reads it later takes `1.23` for 1,23.
 */
export const MONEY_CUT_MARK = "?";

/** The text with its open questions marked (`MONEY_CUT_MARK`); without one, as it is. */
export function markCuts(raw: string, cfg: MoneyConfig): string {
  let out = raw;
  for (const { text, end } of tokenize(raw).operands.reverse())
    if (cfg.cuts?.has(text) && isCut(text, cfg))
      out = out.slice(0, end) + MONEY_CUT_MARK + out.slice(end);
  return out;
}

/** A marked text without its marks, its cuts remembered in `cfg.cuts`; null for any other text. */
export function readCuts(text: string, cfg: MoneyConfig): string | null {
  const pieces = text.split(MONEY_CUT_MARK);
  if (!cfg.cuts || pieces.length === 1) return null;
  const cut = pieces.slice(0, -1).map((p) => tokenize(p).operands.at(-1)!.text);
  const raw = pieces.join("");
  if (!cut.every((op) => isCut(op, cfg)) || tokenize(raw).foreign) return null;
  // `1.23?5` is no text of the field.
  if (pieces.slice(1).some((p) => isNumChar(p[0]))) return null;
  for (const op of cut) cfg.cuts.add(op);
  return raw;
}

/**
 * `deleteFrom` where the field asks about a cut group (`groupCut`): the text stays
 * as it was cut wherever it has two readings, and is remembered as cut. What is
 * already cut stays so in either mode. Any other deletion is `deleteFrom`'s.
 */
export function deleteAsking(
  raw: string,
  from: number,
  to: number,
  cfg: MoneyConfig,
): { raw: string; caret: number } {
  const digits = deleteFrom(raw, from, to, cfg);
  const plain = raw.slice(0, from) + raw.slice(to);
  const [start, end] = operandBounds(plain, from);
  const op = plain.slice(start, end);
  if (!cfg.cuts) return digits;
  // A point somebody typed as a decimal one (`12.50`) is no cut group.
  const wasCut = [from, to].some((at) => cfg.cuts!.has(raw.slice(...operandBounds(raw, at))));
  // `1.2` without its 2: the mark has nothing left to part, and goes with it.
  if (wasCut && op.endsWith(cfg.other) && op.indexOf(cfg.other) === op.length - 1)
    return {
      raw: plain.slice(0, end - 1) + plain.slice(end),
      caret: Math.min(from, end - 1),
    };
  if (!isCut(op, cfg)) return digits;
  if (!wasCut && (cfg.groupCut !== "ask" || digits.raw === plain)) {
    forgetCut(op, cfg);
    return digits;
  }
  cfg.cuts.add(op);
  return { raw: plain, caret: from };
}

/** The text is somebody's own now, and no question; `recallCuts` brings it back. */
function forgetCut(op: string, cfg: MoneyConfig): void {
  if (cfg.cuts?.delete(op)) cfg.retyped?.add(op);
}

/** Before an undo or a redo: the text it brings back may be the one that was cut. */
export function recallCuts(cfg: MoneyConfig): void {
  for (const op of cfg.retyped ?? []) cfg.cuts?.add(op);
  cfg.retyped?.clear();
}

/**
 * What is typed or pasted into a cut operand leaves it cut, until its groups are
 * whole again. An operand is the cut one where it holds a character of it, by its
 * place in the text: `5.5` typed behind `1.23+` is another amount. So is `1.23`
 * typed anew after the cut one is gone: nobody is asked about it.
 */
export function carryCut(before: string, after: string, cfg: MoneyConfig): void {
  if (!cfg.cuts?.size || before === after) return;
  const cut = tokenize(before).operands.filter((o) => cfg.cuts!.has(o.text));
  // What the edit left alone on either side.
  const most = Math.min(before.length, after.length);
  let head = 0;
  while (head < most && before[head] === after[head]) head++;
  let tail = 0;
  while (tail < most - head && before.at(-1 - tail) === after.at(-1 - tail)) tail++;
  const moved = after.length - before.length;
  const meets = (o: Operand, from: number, to: number) => from < to && o.start < to && o.end > from;
  const kept = (o: Operand) =>
    cut.some(
      (c) =>
        meets(o, c.start, Math.min(c.end, head)) ||
        meets(o, Math.max(c.start, before.length - tail) + moved, c.end + moved),
    );
  const partial = tokenize(after).operands.filter((o) => isCut(o.text, cfg));
  const still = new Set(partial.filter(kept).map((o) => o.text));
  for (const { text } of partial) {
    if (still.has(text)) cfg.cuts.add(text);
    else forgetCut(text, cfg);
  }
}

/**
 * One typed character at raw caret `at` (the engine has already removed any
 * selection). Every "no" is a refusal with a reason, never a silent drop;
 * a typed space is a no-op (the display draws its own).
 */
export function typeInto(
  raw: string,
  at: number,
  ch: string,
  cfg: MoneyConfig,
  /** Raw index of the operator the previous key made on its own, if it still stands. */
  autoOp?: number,
): MoneyEdit {
  const c = ch.normalize("NFKC");
  const refuse = (key: MoneyRefusalKey): MoneyEdit => ({
    raw,
    caret: at,
    refused: { key, glyph: ch },
  });
  const put = (
    s: string,
    from = at,
    to = at,
    caret = from + s.length,
  ): MoneyEdit => ({
    raw: raw.slice(0, from) + s + raw.slice(to),
    caret,
    refused: null,
  });

  if (/^\s$/u.test(c)) {
    // A space inside a number (`12 50` would settle to 1.250,00 €) is refused
    // with a reason, never dropped. After an operator, after a separator or
    // behind a complete amount (`12,50 `) it is a no-op: nothing is lost.
    const prev = raw[at - 1];
    if (prev !== undefined && isDigit(prev)) {
      const [from, to] = operandBounds(raw, at);
      const op = raw.slice(from, to);
      const i = op.lastIndexOf(cfg.decimal);
      const complete =
        to === at && i >= 0 && cfg.minor > 0 && op.length - i - 1 >= cfg.minor;
      if (!complete)
        return { raw, caret: at, refused: { key: "moneySpaceInside", glyph: "␣" } };
    }
    return { raw, caret: at, refused: null };
  }
  if (raw.length >= MONEY_MAX_RAW) return refuse("moneyTooLong");
  if (isCurrencyGlyph(c, cfg)) return refuse("moneyEuroThere");

  const before = raw[at - 1];
  const after = raw[at];
  const signed = isMinus(raw[0]);
  // Where an operand starts: the very beginning, or right after the sign.
  const atStart = at === 0 || (at === 1 && signed);

  if (isDigit(c)) {
    // `²` and `①` are marks, not digits (AltGr+2 on a German keyboard).
    if (!/^\p{Nd}$/u.test(ch)) return refuse(cfg.calculate ? "moneyLetters" : "moneyDigitsOnly");
    const [from, to] = operandBounds(raw, at);
    const op = raw.slice(from, at) + c + raw.slice(at, to);
    if (digitsExceed(raw, at, c, cfg)) {
      // `1.234` reads as thousands (the field said 1.234,00 €): a fifth digit
      // breaks the group, it is no third decimal.
      const was = raw.slice(from, to);
      return refuse(
        isGrouped(was, cfg.other, cfg) ? "moneyGroupOfThree" : "moneyThirdDecimal",
      );
    }
    // More than the field can count: refused at the key, like a third
    // decimal, not first found on leave.
    if (operandTooLong(op, cfg)) return refuse("moneyTooLong");
    return { ...putDigits(raw, at, c, cfg), refused: null };
  }

  // Inside a grouped amount, a comma or an operator.
  if ((c === cfg.decimal && cfg.minor > 0) || (isOp(c) && !isLetterOp(c) && cfg.calculate)) {
    const [from, to] = operandBounds(raw, at);
    const op = raw.slice(from, to);
    if (from < at && at < to && groupMark(op, cfg) !== null && readOperand(op, cfg).kind === "ok")
      return typeIntoGrouped(raw, at, ch, cfg);
    // The comma of a cut group says what its point was: `1.2` goes on as `12,`.
    if (from < at && c === cfg.decimal && cfg.cuts?.has(op) && isCut(op, cfg))
      return typeIntoGrouped(raw, at, ch, cfg);
  }

  if (isSep(c)) {
    const [from, to] = operandBounds(raw, at);
    const left = raw.slice(from, at);
    const right = raw.slice(at, to);
    if (cfg.minor === 0) return refuse("moneyThirdDecimal");
    // Typed at the front of an amount that already has its decimals
    // (`12,50 + |8,90`, or `3|8,90` after a first digit): a new amount begins
    // here, so the digits that follow never glue onto the next one. The `+` left behind is tidied on settle if it stays empty.
    if (
      cfg.calculate &&
      c === cfg.decimal &&
      !left.includes(cfg.decimal) &&
      !left.includes(cfg.other) &&
      right.includes(cfg.decimal) &&
      (left === "" ? isOp(raw[at - 1]) : true)
    ) {
      const head = left === "" ? "0" + c : c;
      return {
        raw: raw.slice(0, at) + head + "+" + raw.slice(at),
        caret: at + head.length,
        refused: null,
        autoOp: at + head.length,
      };
    }
    // A second decimal separator, or a grouping char after the decimal one
    // (`12,5.` would flip the reading to English).
    if (c === cfg.decimal && (left + right).includes(cfg.decimal))
      return refuse("moneyOneSeparator");
    if (c === cfg.other && left.includes(cfg.decimal))
      return {
        raw,
        caret: at,
        refused: { key: "moneyOneSeparator", glyph: ch, say: cfg.decimal },
      };
    // Nothing the field accepts may be called unreadable at rest: a
    // grouping char needs a thousands group before it (`1.234.`), never a
    // short one (`1.2.`, `12.5.`) and never another separator (`3..`); a
    // decimal after grouping chars needs the same.
    if (left.includes(cfg.other) && (c === cfg.other || c === cfg.decimal)) {
      if (isSep(left[left.length - 1])) return refuse("moneyOneSeparator");
      if (!isGrouped(left, cfg.other, cfg)) return refuse("moneyGroupOfThree");
    }
    const op = left + c + right;
    if (exceedsDecimals(op, cfg)) return refuse("moneyThirdDecimal");
    // A grouping mark set into an amount with decimals has whole groups behind it
    // (`1234567,50`), and then the others stand too; `1.2,50` is no amount.
    if (c === cfg.other && right.includes(cfg.decimal)) {
      const behind = right.slice(0, right.indexOf(cfg.decimal)).replaceAll(cfg.other, "");
      if (left === "" || behind === "" || behind.length % 3 !== 0)
        return refuse("moneyGroupOfThree");
      const next = refit(raw.slice(0, at) + c + raw.slice(at), at + 1, c, cfg);
      if (readOperand(next.raw.slice(from, next.raw.length - (raw.length - to)), cfg).kind === "bad")
        return refuse("moneyGroupOfThree");
      // The caret stands behind the mark just typed.
      const step = next.raw[next.caret] === cfg.other ? 1 : 0;
      return { raw: next.raw, caret: next.caret + step, refused: null };
    }
    if (right !== "" && readOperand(op, cfg).kind === "bad")
      return refuse("moneyOneSeparator");
    // Structure forms itself: `,5` becomes `0,5`.
    if (left === "") return put("0" + c);
    return put(c);
  }

  if (isOp(c)) {
    const minus = isMinus(c);
    if (!cfg.calculate) {
      if (minus && at === 0 && !signed)
        return cfg.allowNegative ? put(c) : refuse("moneyNoMinus");
      // „rechnen geht danach" would be a lie here: plain amounts only.
      return refuse(minus ? "moneyNoMinus" : "moneyDigitsOnly");
    }
    if (atStart) {
      if (minus && at === 0 && !signed) {
        if (!cfg.allowNegative) return refuse("moneyNoMinus");
        return isOp(after) ? put(c, 0, 1) : put(c);
      }
      if (minus && !cfg.allowNegative) return refuse("moneyNoMinus");
      return refuse(isLetterOp(c) ? "moneyLetters" : "moneyStartOp");
    }
    if (isLetterOp(c)) {
      // `x` is an operator only right after a number (a pending ×, so `3x4,50`
      // can be typed key by key), never inside one (`3,x`, `1x2`).
      if (!isDigit(before) || isNumChar(after)) return refuse("moneyLetters");
    }
    // Calculator rule: a new operator replaces the one just typed before it,
    // and a trailing one. Mid-expression, before an operator that has an
    // amount after it, it opens a slot for a forgotten receipt
    // (`12,50| + 8,90`, type `+3,20`).
    if (isOp(before)) return put(c, at - 1, at, at);
    // The operator the field made itself stands right here: the person's own
    // key steps over it (a closing bracket that is already there).
    if (autoOp === at && isOp(after)) return put(c, at, at + 1, at + 1);
    if (isOp(after) && at + 1 === raw.length) return put(c, at, at + 1, at + 1);
    return put(c);
  }

  return refuse(cfg.calculate ? "moneyLetters" : "moneyDigitsOnly");
}

/**
 * The calculator tidy-up, for a paste and for settle: drop leading operators
 * (a leading minus stays as the sign where negatives are allowed), keep only
 * the last of consecutive operators. The caret (raw index) follows the
 * characters it sat between. Trailing operators are kept (a paste may end
 * in one; settle removes them itself).
 */
export function tidyExpression(
  raw: string,
  caret: number,
  cfg: MoneyConfig,
): {
  raw: string;
  caret: number;
  droppedStartOp: boolean;
  droppedMinus: boolean;
} {
  let out = "";
  let outCaret = caret === 0 ? 0 : -1;
  let droppedStartOp = false;
  let droppedMinus = false;
  let lastKind: "start" | "sign" | "num" | "op" = "start";
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i]!;
    if (isOp(c)) {
      if (lastKind === "start") {
        if (isMinus(c) && cfg.allowNegative) {
          out += c;
          lastKind = "sign";
        } else if (isMinus(c)) droppedMinus = true;
        else droppedStartOp = true;
      } else if (lastKind === "sign") {
        droppedStartOp = true;
      } else if (lastKind === "op") {
        out = out.slice(0, -1) + c;
      } else {
        out += c;
        lastKind = "op";
      }
    } else {
      out += c;
      lastKind = "num";
    }
    if (i + 1 === caret) outCaret = out.length;
  }
  if (outCaret < 0) outCaret = out.length;
  return { raw: out, caret: outCaret, droppedStartOp, droppedMinus };
}

// ── Settle (leave, and before submit) ─────────────────────────────────────

export interface MoneySettled {
  /** What the field holds afterwards. */
  raw: string;
  /** The working in compact raw form, to restore with „Rechenweg zeigen"; null without one. */
  expressionRaw: string | null;
  /** The working as a sentence shows it (`12,50 + 3,20 + 8,90`); null without one. */
  expression: string | null;
  /** A single amount that lost digits below the minor unit: the text it had (`12,555`). */
  roundedFrom: string | null;
  minor: number | null;
  rounded: boolean;
  terms: number;
  eval: MoneyEval;
}

/** `12,50+3,` → `12,50+3`; a bare `,` operand goes with its separator. */
function dropTrailingSeparators(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i]!;
    if (isSep(c) && (i === raw.length - 1 || isOp(raw[i + 1]))) continue;
    out += c;
  }
  return out;
}
/** A bare separator operand leaves an operator with nothing after it. */
function tidyTrailing(r: string): string {
  while (isOp(r[r.length - 1])) r = r.slice(0, -1);
  return r;
}

/**
 * Tidy, drop a trailing operator and separator, then:
 * a single number settles into its canonical form (`1234,5` → `1.234,50`);
 * a VALID expression collapses to its result and keeps its working; anything
 * else stays as typed so the person sees what the line is talking about. An
 * ambiguous operand stays too: that question is the person's to answer.
 */
export function settleMoney(raw: string, cfg: MoneyConfig): MoneySettled {
  // A leading minus where negatives are off is the value's own problem, kept
  // as typed so the line names it: tidying first dropped the sign and settled
  // a prefill or a restore of „-5" into a silent +5,00.
  // Spaces around an operator are layout, not text: a prefill or a restore
  // of „–5 + 10" settles as the server reads it (parseMoneyText), never as
  // unreadable.
  const typed = [...raw.trim()]
    .map((c, i, all) => (/\s/.test(c) && (isOp(all[i - 1]) || isOp(all[i + 1])) ? "" : c))
    .join("");
  if (typed !== raw.trim()) return settleMoney(typed, cfg);
  if (!cfg.allowNegative && /^[-−–]/.test(typed) && /\d/.test(typed)) {
    const ev = evaluateMoney(typed, cfg);
    if (ev.issue?.key === "moneyNegative")
      return {
        raw: typed,
        expressionRaw: null,
        expression: null,
        roundedFrom: null,
        minor: ev.minor,
        rounded: ev.rounded,
        terms: ev.terms,
        eval: ev,
      };
  }
  // A leading sign that starts an expression (`-5+10`) is never tidied away
  // either: the tidy drops it where negatives are off, and „-5+10" settled to
  // 15,00 while it means 5,00.
  const lead = !cfg.allowNegative && /^[-−–]/.test(typed) && /\d/.test(typed) ? "-" : "";
  // A space after the sign (`- 5+10`, `–5 + 10`) goes with it, as the server read does.
  let r = tidyExpression(lead ? typed.slice(1).trimStart() : raw, raw.length, cfg).raw;
  // A trailing operator goes, and so does a sign with nothing after it.
  while (isOp(r[r.length - 1])) r = r.slice(0, -1);
  // Every operand is finished the way a single amount is: a separator with
  // nothing after it goes (`3,` → 3, `5+,` → 5), so „12,50 + 3,“ settles to
  // 15,50 instead of dead-ending.
  r = tidyTrailing(tidyExpression(dropTrailingSeparators(r), 0, cfg).raw);
  if (lead && r !== "") r = lead + r;
  const ev = evaluateMoney(r, cfg);
  const keep = (x: string): MoneySettled => ({
    raw: x,
    expressionRaw: null,
    expression: null,
    roundedFrom: ev.rounded && !ev.expression && x !== r ? r : null,
    minor: ev.minor,
    rounded: ev.rounded,
    terms: ev.terms,
    eval: ev,
  });
  if (ev.minor === null || ev.ambiguous || ev.issue?.key === "moneyUnreadable")
    return keep(r);
  if (!ev.expression) {
    // One number: canonical form, whatever its bounds (the line says those).
    return keep(
      ev.verdict === "invalid" && ev.issue?.key === "moneyNegative"
        ? r
        : formatAmountRaw(ev.minor, cfg),
    );
  }
  if (ev.verdict !== "valid") return keep(r);
  const settledRaw = formatAmountRaw(ev.minor, cfg);
  return {
    raw: settledRaw,
    expressionRaw: r,
    expression: prettyExpression(r, cfg),
    roundedFrom: null,
    minor: ev.minor,
    rounded: ev.rounded,
    terms: ev.terms,
    eval: {
      ...evaluateMoney(settledRaw, cfg),
      rounded: ev.rounded,
      terms: ev.terms,
    },
  };
}

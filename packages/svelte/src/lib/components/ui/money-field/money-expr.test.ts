// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  refusalText,
} from "./money-messages.js";
import {
  MONEY_CEILING,
  displayMoney,
  evaluateMoney,
  exceedsDecimals,
  formatAmountRaw,
  moneyAtRest,
  moneyConfig,
  prettyExpression,
  readOperand,
  settleMoney,
  tidyExpression,
  typeInto,
  type MoneyConfig,
  type MoneyEdit,
} from "./money-expr.js";
import { moneyMessagesDe } from "../../../locales/de/index.js";

/**
 * The parser an application used before the money field existed, frozen here
 * as an oracle: the field must read every plain amount the way that parser did
 * (it is a copy, so it never drifts when an application changes its own). Only
 * where a text has two readings that parser took one of them; the field does not.
 */
function parseBetragCents(raw: string): number {
  if (!raw) return NaN;
  if (raw.includes("-")) return NaN;
  let cleaned = raw.replace(/[^\d,.]/g, "");
  if (!cleaned) return NaN;
  const hasComma = cleaned.includes(",");
  const hasDot = cleaned.includes(".");
  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")) {
      cleaned = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      cleaned = cleaned.replace(/,/g, "");
    }
  } else if (hasComma) {
    cleaned = cleaned.replace(",", ".");
  } else if (hasDot) {
    if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) cleaned = cleaned.replace(/\./g, "");
  }
  const parts = cleaned.split(".");
  if (parts.length > 2) return NaN;
  const wholeStr = parts[0] || "0";
  const fracStr = (parts[1] ?? "").padEnd(2, "0").slice(0, 2);
  if (!/^\d+$/.test(wholeStr) || !/^\d{2}$/.test(fracStr)) return NaN;
  return Number(wholeStr) * 100 + Number(fracStr);
}

const de = moneyConfig();
const deNeg = moneyConfig({ allowNegative: true });
const en = moneyConfig({ locale: "en-US" });

/** Type `keys` one by one at the end of `raw` (or at `at`), stopping at nothing. */
function typeAll(
  keys: string,
  cfg: MoneyConfig = de,
  raw = "",
  at = raw.length,
) {
  const steps: MoneyEdit[] = [];
  let cur = { raw, caret: at };
  for (const k of keys) {
    const r = typeInto(cur.raw, cur.caret, k, cfg);
    steps.push(r);
    cur = { raw: r.raw, caret: r.caret };
  }
  return {
    ...cur,
    steps,
    refusals: steps.filter((s) => s.refused).map((s) => s.refused!.key),
  };
}

const minorOf = (raw: string, cfg: MoneyConfig = de) =>
  evaluateMoney(raw, cfg).minor;

// ── Operands: parity with the earlier parser ───────────────────────────────

describe("readOperand parity with parseBetragCents (de-DE)", () => {
  // The cases of that parser's own tests, plus its doc comment's.
  const cases: [string, number][] = [
    ["12,50", 1250],
    ["1.000,50", 100050],
    ["1.000", 100000],
    ["12.50", 1250],
    ["1,000.50", 100050],
    ["1000", 100000],
    ["100", 10000],
    ["0,99", 99],
    ["1.000.000,99", 100000099],
    ["1.234.567", 123456700],
    [",5", 50],
    ["12,5", 1250],
    ["1234.5", 123450],
  ];
  it.each(cases)("%s → %i", (s, cents) => {
    expect(parseBetragCents(s)).toBe(cents);
    expect(minorOf(s)).toBe(cents);
  });

  it("rejects what parseBetragCents rejects: 1.234.56 has no reading", () => {
    expect(parseBetragCents("1.234.56")).toBeNaN();
    // …but it is a thousands group still being typed on its way to 1.234.567.
    expect(evaluateMoney("1.234.56", de).verdict).toBe("partial");
    expect(evaluateMoney("1.234.56", de).minor).toBeNull();
    expect(evaluateMoney("1.2.3", de).verdict).toBe("invalid");
    expect(evaluateMoney("1.2.3", de).issue).toEqual({
      key: "moneyUnreadable",
      text: "1.2.3",
    });
  });

  // One reading only: whole groups that do not start with a zero, or none.
  const ONE_READING = [
    /^\d*(,\d*)?$/, // 1234,5
    /^[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/, // 1.234,5
    /^[1-9]\d{0,2}(,\d{3})+\.\d*$/, // 1,234.5
    /^([1-9]\d*|0?(?!\.\d{3}$))\.\d*$/, // 1234.5, 0.5, but not 0.500
  ];

  it("agrees with parseBetragCents on every operand of 1–7 chars with one reading, and refuses the others", () => {
    // Exhaustive over a small alphabet: digits 0/1/5 and both separators.
    const alphabet = ["0", "1", "5", ",", "."];
    let compared = 0;
    let refused = 0;
    const walk = (s: string) => {
      if (/\d/.test(s)) {
        const r = readOperand(s, de);
        const oneReading = ONE_READING.some((re) => re.test(s));
        if (r.kind === "ok") {
          expect(oneReading, s).toBe(true);
          if (r.decimals <= 2) {
            expect(Number((r.value.n * 100n) / r.value.d), s).toBe(parseBetragCents(s));
            compared++;
          }
        } else if (r.kind === "bad") {
          // parseBetragCents took every group for one ("0.250", "1.5,50"): a
          // number nobody typed.
          expect(oneReading, s).toBe(false);
          refused++;
        }
      }
      if (s.length < 7) for (const c of alphabet) walk(s + c);
    };
    walk("");
    expect(compared).toBeGreaterThan(10_000);
    expect(refused).toBeGreaterThan(10_000);
  });

  it("keeps a third decimal exact instead of truncating it (the rounding is stated)", () => {
    const r = readOperand("12,345", de);
    expect(r.kind === "ok" && r.decimals).toBe(3);
    expect(evaluateMoney("12,3456", de)).toMatchObject({
      minor: 1235,
      rounded: true,
    });
  });

  it("an empty whole part reads as zero; a lone separator is partial", () => {
    expect(minorOf(",5")).toBe(50);
    expect(readOperand(",", de).kind).toBe("partial");
    expect(evaluateMoney(",", de).verdict).toBe("partial");
  });
});

// ── Arithmetic ────────────────────────────────────────────────────────────

describe("evaluateMoney arithmetic (exact, integer cents)", () => {
  it.each([
    ["12,50+3,20+8,90", 2460],
    ["3×4,50", 1350],
    ["3x4,50", 1350],
    ["3*4,50", 1350],
    ["1.000+2,50", 100250],
    ["2+3×4", 1400],
    ["2×3+4", 1000],
    ["10-2-3", 500],
    ["12:4:3", 100],
    ["0,1+0,2", 30],
    ["100−150+100", 5000],
    ["19,99×3", 5997],
    ["1,234.56+1", 123556],
  ])("%s = %i", (raw, cents) => {
    const ev = evaluateMoney(raw, de);
    expect(ev.verdict).toBe("valid");
    expect(ev.minor).toBe(cents);
    expect(ev.rounded).toBe(false);
  });

  it("10 : 3 is 3,33 and says it was rounded; 2 : 3 is 0,67 (half away from zero)", () => {
    expect(evaluateMoney("10:3", de)).toMatchObject({
      verdict: "valid",
      minor: 333,
      rounded: true,
    });
    expect(evaluateMoney("2:3", de)).toMatchObject({
      minor: 67,
      rounded: true,
    });
    expect(evaluateMoney("0,05:2", de)).toMatchObject({
      minor: 3,
      rounded: true,
    });
    expect(evaluateMoney("-0,05:2", deNeg)).toMatchObject({
      minor: -3,
      rounded: true,
    });
  });

  it("a negative result is invalid where only positive amounts go, valid where negatives are allowed", () => {
    expect(evaluateMoney("100−150", de)).toMatchObject({
      verdict: "invalid",
      issue: { key: "moneyNegative" },
    });
    expect(evaluateMoney("100−150", deNeg)).toMatchObject({
      verdict: "valid",
      minor: -5000,
    });
    expect(evaluateMoney("-12,50", deNeg)).toMatchObject({
      verdict: "valid",
      minor: -1250,
    });
    expect(evaluateMoney("-3×4", deNeg).minor).toBe(-1200);
  });

  it("division by zero is invalid, and only a value that ends in a number is at rest", () => {
    expect(evaluateMoney("5/0", de)).toMatchObject({
      verdict: "invalid",
      issue: { key: "moneyDivZero" },
      atRest: true,
    });
    expect(evaluateMoney("5/0+", de)).toMatchObject({
      verdict: "invalid",
      atRest: false,
    });
    expect(moneyAtRest("12,50+")).toBe(false);
    expect(moneyAtRest("12,")).toBe(false);
    expect(moneyAtRest("12,5")).toBe(true);
  });

  it("min and max are inclusive bounds in minor units", () => {
    const cfg = moneyConfig({ min: 100, max: 10_000 });
    expect(evaluateMoney("1", cfg).verdict).toBe("valid");
    expect(evaluateMoney("0,99", cfg)).toMatchObject({
      verdict: "invalid",
      issue: { key: "moneyBelowMin", min: 100 },
    });
    expect(evaluateMoney("100", cfg).verdict).toBe("valid");
    expect(evaluateMoney("50+50,01", cfg)).toMatchObject({
      issue: { key: "moneyAboveMax", max: 10_000 },
    });
  });

  it("overflow: a result beyond what a number holds exactly is invalid, never a wrong number", () => {
    const ev = evaluateMoney("99999999999999999×99", de);
    expect(ev).toMatchObject({
      verdict: "invalid",
      minor: null,
      // No `max` was set: the field's own ceiling, said without a number.
      issue: { key: "moneyTooBig" },
    });
    expect(moneyConfig({ max: Number.MAX_VALUE }).max).toBe(MONEY_CEILING);
  });

  it("a trailing operator is partial, and the live sum is what is already there", () => {
    expect(evaluateMoney("12,50+", de)).toMatchObject({
      verdict: "partial",
      minor: 1250,
      expression: false,
    });
    expect(evaluateMoney("12,50+3,20+", de)).toMatchObject({
      verdict: "partial",
      minor: 1570,
      expression: true,
      terms: 2,
    });
  });

  it("gaps left by deleting are partial and add up without the gap", () => {
    expect(evaluateMoney("12++3", de)).toMatchObject({
      verdict: "partial",
      minor: 1500,
    });
    expect(evaluateMoney("12+×3", de)).toMatchObject({
      verdict: "partial",
      minor: 3600,
    });
    expect(evaluateMoney("+3", de)).toMatchObject({
      verdict: "partial",
      minor: 300,
      issue: { key: "moneyStartOp" },
    });
  });

  it("an unfinished operand shows no sum at all", () => {
    expect(evaluateMoney("12+1.234.5", de)).toMatchObject({
      verdict: "partial",
      minor: null,
    });
    expect(evaluateMoney("12+,", de)).toMatchObject({
      verdict: "partial",
      minor: null,
    });
  });

  it("text that is not money is malformed", () => {
    expect(evaluateMoney("12 €", de).verdict).toBe("malformed");
    expect(evaluateMoney("", de).verdict).toBe("empty");
  });

  it("a currency without minor units rounds to whole units", () => {
    const jpy = moneyConfig({ currency: "JPY", locale: "ja-JP" });
    expect(evaluateMoney("10/3", jpy)).toMatchObject({
      minor: 3,
      rounded: true,
    });
  });

  it("agrees with an independent bigint reference evaluator on random expressions", () => {
    let seed = 42;
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed % n;
    };
    const ops = ["+", "-", "*", "/"];
    for (let k = 0; k < 2000; k++) {
      const n = 1 + rnd(5);
      const nums: [bigint, number][] = []; // [digits, decimals]
      const opsUsed: string[] = [];
      let raw = "";
      for (let i = 0; i < n; i++) {
        const decimals = rnd(3);
        const digits = BigInt(rnd(100000));
        nums.push([digits, decimals]);
        const s = digits.toString().padStart(decimals + 1, "0");
        raw += decimals ? `${s.slice(0, -decimals)},${s.slice(-decimals)}` : s;
        if (i < n - 1) {
          const op = ops[rnd(4)]!;
          opsUsed.push(op);
          raw += op;
        }
      }
      expect(evaluateMoney(raw, deNeg).minor, raw).toBe(
        reference(nums, opsUsed),
      );
    }
  });
});

/**
 * Reference: scale every operand to a common 10^-6 grid as a fraction and
 * fold with the textbook two-stack precedence algorithm. Independent of the
 * implementation's rational type and its single-pass combine.
 */
function reference(nums: [bigint, number][], ops: string[]): number | null {
  type F = [bigint, bigint];
  const g = (a: bigint, b: bigint): bigint =>
    b === 0n ? (a < 0n ? -a : a) : g(b, a % b);
  const red = ([n, d]: F): F => {
    if (d < 0n) [n, d] = [-n, -d];
    const x = g(n, d) || 1n;
    return [n / x, d / x];
  };
  const vals: F[] = [];
  const stack: string[] = [];
  const prec = (o: string) => (o === "*" || o === "/" ? 2 : 1);
  let divZero = false;
  const apply = () => {
    const o = stack.pop()!;
    const b = vals.pop()!;
    const a = vals.pop()!;
    if (o === "+") vals.push(red([a[0] * b[1] + b[0] * a[1], a[1] * b[1]]));
    if (o === "-") vals.push(red([a[0] * b[1] - b[0] * a[1], a[1] * b[1]]));
    if (o === "*") vals.push(red([a[0] * b[0], a[1] * b[1]]));
    if (o === "/") {
      if (b[0] === 0n) {
        divZero = true;
        vals.push([0n, 1n]);
      } else vals.push(red([a[0] * b[1], a[1] * b[0]]));
    }
  };
  nums.forEach(([digits, decimals], i) => {
    vals.push(red([digits, 10n ** BigInt(decimals)]));
    const o = ops[i];
    if (o === undefined) return;
    while (stack.length && prec(stack.at(-1)!) >= prec(o)) apply();
    stack.push(o);
  });
  while (stack.length) apply();
  if (divZero) return null;
  const [n, d] = vals[0]!;
  const neg = n < 0n;
  const a = (neg ? -n : n) * 100n;
  let q = a / d;
  if ((a % d) * 2n >= d) q += 1n;
  const cents = neg ? -q : q;
  return cents > BigInt(Number.MAX_SAFE_INTEGER) ||
    -cents > BigInt(Number.MAX_SAFE_INTEGER)
    ? null
    : Number(cents);
}

// ── Typing ────────────────────────────────────────────────────────────────

describe("typeInto: nothing the field accepts is later unreadable", () => {
  it.each([
    ["3..2", "3.", "moneyOneSeparator"],
    ["1.2.3", "1.2", "moneyGroupOfThree"],
    ["12.5.6", "12.5", "moneyGroupOfThree"],
    ["3.,2", "3.", "moneyOneSeparator"],
    ["1.2,5", "1.2", "moneyGroupOfThree"],
  ])("%s stops at %s with %s", (keys, kept, key) => {
    const r = typeAll(keys);
    expect(r.raw.startsWith(kept)).toBe(true);
    expect(r.refusals[0]).toBe(key);
    expect(evaluateMoney(r.raw, de).issue?.key).not.toBe("moneyUnreadable");
  });
  it("the refusal line names the glyph that was typed", () => {
    expect(refusalText("moneyOneSeparator", moneyMessagesDe, "€", "", ".")).toBe(
      "Ein Punkt pro Betrag reicht.",
    );
    expect(refusalText("moneyOneSeparator", moneyMessagesDe, "€", "", ",")).toBe(
      "Ein Komma pro Betrag reicht.",
    );
    const r = typeAll("1..2");
    expect(r.steps.find((x) => x.refused)?.refused).toMatchObject({
      key: "moneyOneSeparator",
      glyph: ".",
    });
  });

  it("a real thousands group still types: 1.234.567,89", () => {
    const r = typeAll("1.234.567,89");
    expect(r.refusals).toEqual([]);
    expect(r.raw).toBe("1.234.567,89");
  });
  it("whatever a sloppy burst leaves is never unreadable", () => {
    const r = typeAll("12,,5o0++3..2 0");
    expect(evaluateMoney(r.raw, de).issue?.key).not.toBe("moneyUnreadable");
  });
});

describe("typeInto", () => {
  it("3x4,50 can be typed key by key", () => {
    const verdicts: string[] = [];
    let raw = "";
    for (const k of "3x4,50") {
      const r = typeInto(raw, raw.length, k, de);
      expect(r.refused, `typing ${k} after ${raw}`).toBeNull();
      raw = r.raw;
      verdicts.push(evaluateMoney(raw, de).verdict);
    }
    expect(raw).toBe("3x4,50");
    // `3` alone is a whole amount (3,00 €): valid. An earlier draft listed it
    // as partial.
    expect(verdicts).toEqual([
      "valid",
      "partial",
      "valid",
      "partial",
      "valid",
      "valid",
    ]);
    expect(evaluateMoney(raw, de).minor).toBe(1350);
  });

  it("12,50 + 3,20 + 8,90 typed", () => {
    const r = typeAll("12,50+3,20+8,90");
    expect(r.refusals).toEqual([]);
    expect(minorOf(r.raw)).toBe(2460);
  });

  it("x is refused at the start, after an operator and inside a number", () => {
    expect(typeAll("x5").refusals).toEqual(["moneyLetters"]);
    expect(typeAll("3,x").refusals).toEqual(["moneyLetters"]);
    expect(typeAll("3+x").refusals).toEqual(["moneyLetters"]);
    expect(typeInto("12", 1, "x", de).refused?.key).toBe("moneyLetters");
    expect(typeInto("12", 2, "X", de)).toMatchObject({
      raw: "12X",
      refused: null,
    });
  });

  it("a new operator replaces the neighbouring one (calculator rule)", () => {
    expect(typeInto("12+", 3, "-", de)).toMatchObject({
      raw: "12-",
      caret: 3,
      refused: null,
    });
    expect(typeInto("12+", 3, "*", de)).toMatchObject({ raw: "12*", caret: 3 });
    // Right after an operator: it is replaced (operator change).
    expect(typeInto("12+3", 3, "×", de)).toMatchObject({ raw: "12×3", caret: 3 });
    // A trailing operator after the caret is replaced too.
    expect(typeInto("12+", 2, "x", de)).toMatchObject({ raw: "12x", caret: 3 });
  });

  it("mid-expression, an operator before an amount opens a slot for a forgotten receipt", () => {
    expect(typeInto("12,50+8,90", 5, "+", de)).toMatchObject({
      raw: "12,50++8,90",
      caret: 6,
      refused: null,
    });
    // Typed key by key: 12,50| + 8,90, then „+3,20“.
    let r = { raw: "12,50+8,90", caret: 5 };
    for (const k of "+3,20") r = typeInto(r.raw, r.caret, k, de);
    expect(r.raw).toBe("12,50+3,20+8,90");
    expect(evaluateMoney(r.raw, de).minor).toBe(2460);
  });

  it("a comma typed at the front of an amount with decimals opens a new amount, never glues", () => {
    // Caret at the start of „8,90“: „3,20+“ must not become 320 + 8,90.
    let r = { raw: "12,50+8,90", caret: 6 };
    for (const k of "3,20+") r = typeInto(r.raw, r.caret, k, de);
    expect(settleMoney(r.raw, de)).toMatchObject({ minor: 2460 });
    // A comma right after the operator becomes `0,` of a new amount.
    expect(typeInto("12,50+8,90", 6, ",", de)).toMatchObject({
      raw: "12,50+0,+8,90",
      caret: 8,
    });
  });

  it("a third decimal is refused with a reason, the value unchanged", () => {
    const r = typeInto("12,34", 5, "5", de);
    expect(r).toMatchObject({
      raw: "12,34",
      caret: 5,
      refused: { key: "moneyThirdDecimal", glyph: "5" },
    });
    // In the middle of the cents, too.
    expect(typeInto("12,34", 4, "9", de).refused?.key).toBe(
      "moneyThirdDecimal",
    );
    // A separator that would leave three decimals behind it.
    expect(typeInto("12345", 2, ",", de).refused?.key).toBe(
      "moneyThirdDecimal",
    );
    // Per operand: the next amount starts fresh.
    expect(typeAll("12,34+5,67").refusals).toEqual([]);
  });

  it("thousands dots are grouping, not decimals (as today)", () => {
    expect(typeAll("1.234").refusals).toEqual([]);
    expect(typeAll("1.234.567,89").refusals).toEqual([]);
    expect(minorOf("1.234.567,89")).toBe(123456789);
    // `1.234` reads as thousands, so a fifth digit breaks the group.
    expect(typeAll("1.2345").refusals).toEqual(["moneyGroupOfThree"]);
    expect(exceedsDecimals("1.234", de)).toBe(false);
  });

  it("one decimal separator per amount", () => {
    expect(typeAll("12,5,").refusals).toEqual(["moneyOneSeparator"]);
    expect(typeAll("12,5.").refusals).toEqual(["moneyOneSeparator"]);
    expect(typeInto("1234,5", 1, ".", de).refused).toBeNull(); // a thousands dot before the comma
  });

  it("a separator where an amount starts becomes 0,", () => {
    expect(typeInto("", 0, ",", de)).toMatchObject({ raw: "0,", caret: 2 });
    expect(typeInto("12+", 3, ",", de)).toMatchObject({
      raw: "12+0,",
      caret: 5,
    });
  });

  it("a leading minus: refused where only positive amounts go, the sign where negatives are allowed", () => {
    expect(typeInto("", 0, "-", de).refused?.key).toBe("moneyNoMinus");
    expect(typeInto("", 0, "−", de).refused?.key).toBe("moneyNoMinus");
    expect(typeInto("5", 0, "-", de).refused?.key).toBe("moneyNoMinus");
    expect(typeInto("", 0, "-", deNeg)).toMatchObject({
      raw: "-",
      refused: null,
    });
    expect(typeInto("-", 1, "-", deNeg).refused?.key).toBe("moneyStartOp");
    expect(typeInto("+3", 0, "-", deNeg)).toMatchObject({ raw: "-3" });
  });

  it("+ × : at the very start are refused", () => {
    for (const op of ["+", "×", "*", ":", "/", "÷"]) {
      expect(typeInto("", 0, op, de).refused?.key, op).toBe("moneyStartOp");
    }
  });

  it("€ is refused with a smile, letters and ( ) % with the operator list", () => {
    expect(typeInto("12", 2, "€", de).refused).toEqual({
      key: "moneyEuroThere",
      glyph: "€",
    });
    for (const c of ["a", "E", "(", ")", "%", "$", "#"]) {
      expect(typeInto("12", 2, c, de).refused?.key, c).toBe("moneyLetters");
    }
    expect(
      typeInto("12", 2, "$", moneyConfig({ currency: "USD", locale: "en-US" }))
        .refused?.key,
    ).toBe("moneyEuroThere");
  });

  it("a typed space outside a number changes nothing and refuses nothing", () => {
    for (const [raw, at] of [["", 0], ["12+", 3], ["12+3", 3]] as const) {
      expect(typeInto(raw, at, " ", de)).toEqual({ raw, caret: at, refused: null });
    }
  });

  it("a typed space inside or after a number is refused, never dropped", () => {
    for (const [raw, at] of [["12", 2], ["12,5", 4], ["1250", 2]] as const) {
      expect(typeInto(raw, at, " ", de), raw).toEqual({
        raw,
        caret: at,
        refused: { key: "moneySpaceInside", glyph: "␣" },
      });
    }
    expect(typeAll("12 50").refusals).toEqual(["moneySpaceInside"]);
    expect(typeAll("12 50").raw).toBe("1250");
  });

  it("a space after a separator or a complete amount is a no-op, not a refusal", () => {
    for (const [raw, at] of [["12,", 3], ["12+3,", 5], ["12,50", 5]] as const) {
      expect(typeInto(raw, at, " ", de), raw).toEqual({ raw, caret: at, refused: null });
    }
    expect(typeAll("12,50 ").refusals).toEqual([]);
    expect(typeAll("12+ 3, ").refusals).toEqual([]);
  });

  it("a second separator after the comma names the comma, not the typed point", () => {
    const r = typeAll("12,5.");
    const step = r.steps.find((x) => x.refused)?.refused;
    expect(step).toMatchObject({ key: "moneyOneSeparator", glyph: ".", say: "," });
    expect(
      refusalText("moneyOneSeparator", moneyMessagesDe, "€", "", step?.say ?? step?.glyph),
    ).toBe("Ein Komma pro Betrag reicht.");
  });

  it("full-width digits from an IME count as digits", () => {
    expect(typeInto("1", 1, "２", de)).toMatchObject({ raw: "12" });
  });

  it("calculate off: plain amounts only", () => {
    const plain = moneyConfig({ calculate: false });
    expect(typeInto("12", 2, "+", plain).refused?.key).toBe("moneyDigitsOnly");
    expect(typeInto("12", 2, "x", plain).refused?.key).toBe("moneyDigitsOnly");
    expect(typeInto("12", 2, "a", plain).refused?.key).toBe("moneyDigitsOnly");
    expect(typeInto("12", 2, "-", plain).refused?.key).toBe("moneyNoMinus");
    expect(
      typeInto(
        "",
        0,
        "-",
        moneyConfig({ calculate: false, allowNegative: true }),
      ).refused,
    ).toBeNull();
  });

  it("the raw value has a length ceiling", () => {
    expect(typeInto("1".repeat(400), 400, "1", de).refused?.key).toBe(
      "moneyTooLong",
    );
  });

  it("English locale: the dot is the decimal, commas group", () => {
    const r = typeAll("1,234.56", en);
    expect(r.refusals).toEqual([]);
    expect(minorOf(r.raw, en)).toBe(123456);
    expect(typeAll("1.234", en).refusals).toEqual(["moneyThirdDecimal"]);
    // In German, the same keys stop at the third decimal.
    expect(typeAll("1,234", de).refusals).toEqual(["moneyThirdDecimal"]);
  });
});

// ── Ambiguity ─────────────────────────────────────────────────────────────

describe("the 1,234 question", () => {
  it("is partial with both readings and never 123 cents on its own", () => {
    const ev = evaluateMoney("1,234", de);
    expect(ev.verdict).toBe("partial");
    expect(ev.minor).toBeNull();
    expect(ev.ambiguous).toEqual({
      start: 0,
      end: 5,
      thousands: { minor: 123400, raw: "1.234,00" },
      decimal: { minor: 123, raw: "1,23", rounded: true },
    });
  });

  it("names the operand's range inside an expression", () => {
    expect(evaluateMoney("5+12,345", de).ambiguous).toMatchObject({
      start: 2,
      end: 8,
    });
  });

  it("is the mirror case in English", () => {
    expect(evaluateMoney("1.234", en).ambiguous?.thousands.minor).toBe(123400);
    expect(evaluateMoney("1,234", en)).toMatchObject({
      verdict: "valid",
      minor: 123400,
    });
    expect(evaluateMoney("1.234", de)).toMatchObject({
      verdict: "valid",
      minor: 123400,
      ambiguous: null,
    });
  });
});

// ── Settle ────────────────────────────────────────────────────────────────

describe("an ambiguous group never starts with 0", () => {
  it("0,005 is a rounding, not a question; 1,234 still asks", () => {
    expect(evaluateMoney("0,005", de).ambiguous).toBeNull();
    expect(evaluateMoney("0,005", de).minor).toBe(1);
    expect(evaluateMoney("1,234", de).ambiguous).not.toBeNull();
  });
});

describe("settleMoney", () => {
  it("an operand that ends in a separator is finished like a single amount", () => {
    expect(settleMoney("12,50+3,", de)).toMatchObject({ minor: 1550, raw: "15,50" });
    expect(settleMoney("12,50+3.", de)).toMatchObject({ minor: 1550, raw: "15,50" });
    expect(settleMoney("5+,", de)).toMatchObject({ minor: 500, raw: "5,00" });
    expect(settleMoney("5+,+3", de)).toMatchObject({ minor: 800 });
    expect(settleMoney("3,", de)).toMatchObject({ minor: 300, raw: "3,00" });
  });

  it("a single number settles into German form", () => {
    expect(settleMoney("1234,5", de)).toMatchObject({
      raw: "1.234,50",
      expression: null,
      minor: 123450,
    });
    expect(settleMoney("12,", de).raw).toBe("12,00");
    expect(settleMoney(",5", de).raw).toBe("0,50");
    expect(settleMoney("1234.5", de).raw).toBe("1.234,50");
  });

  it("an expression collapses to its result and keeps its working", () => {
    const s = settleMoney("12,50+3,20+8,90", de);
    expect(s).toMatchObject({
      raw: "24,60",
      expressionRaw: "12,50+3,20+8,90",
      expression: "12,50 + 3,20 + 8,90",
      minor: 2460,
      rounded: false,
      terms: 3,
    });
    expect(s.eval.verdict).toBe("valid");
    expect(settleMoney("3x4,50", de).expression).toBe("3 × 4,50");
  });

  it("drops a trailing operator first", () => {
    expect(settleMoney("12,50+", de)).toMatchObject({
      raw: "12,50",
      expression: null,
    });
    expect(settleMoney("12,50+3+", de)).toMatchObject({
      raw: "15,50",
      expression: "12,50 + 3",
    });
    expect(settleMoney("-", deNeg).raw).toBe("");
  });

  it("says when it rounded", () => {
    expect(settleMoney("10:3", de)).toMatchObject({
      raw: "3,33",
      rounded: true,
      eval: { rounded: true },
    });
    expect(settleMoney("12,3456", de)).toMatchObject({
      raw: "12,35",
      rounded: true,
    });
  });

  it("keeps what the line talks about: an invalid expression, an unanswered question", () => {
    expect(settleMoney("5/0", de)).toMatchObject({
      raw: "5/0",
      expression: null,
    });
    expect(settleMoney("100-150", de)).toMatchObject({
      raw: "100-150",
      eval: { issue: { key: "moneyNegative" } },
    });
    expect(settleMoney("1,234", de).raw).toBe("1,234");
  });

  it("tidies what deleting left behind", () => {
    expect(settleMoney("12++3", de).raw).toBe("15,00");
    expect(settleMoney("+3", de).raw).toBe("3,00");
  });

  it("negative results where negatives are allowed", () => {
    expect(settleMoney("100-150", deNeg)).toMatchObject({
      raw: "-50,00",
      minor: -5000,
    });
  });

  it("English locale", () => {
    expect(settleMoney("1234.5+1", en)).toMatchObject({
      raw: "1,235.50",
      expression: "1,234.50 + 1",
    });
  });
});

// ── Display and caret maps ────────────────────────────────────────────────

describe("displayMoney", () => {
  it("spaces the operators, not the sign", () => {
    expect(displayMoney("12,50+3,20x2").text).toBe("12,50 + 3,20 x 2");
    expect(displayMoney("12+").text).toBe("12 + ");
    // The sign is the true minus; an operator stays as it was typed.
    expect(displayMoney("-12-3").text).toBe("−12 - 3");
    expect(displayMoney("3*4/2-1", { glyphs: "math" }).text).toBe(
      "3 × 4 : 2 − 1",
    );
  });

  it("round-trips every raw caret, and a caret after an operator sits after its space", () => {
    for (const raw of [
      "",
      "12",
      "12+",
      "12,50+3,20+8,90",
      "-3x4",
      "+3",
      "12++3",
    ]) {
      const d = displayMoney(raw);
      for (let i = 0; i <= raw.length; i++)
        expect(d.toRaw(d.toDisplay(i)), `${raw}@${i}`).toBe(i);
    }
    const d = displayMoney("12+3");
    expect(d.toDisplay(3)).toBe(5); // "12 + |3"
    expect(d.toDisplay(2)).toBe(2); // "12| + 3"
    // Display carets inside the spaces snap to the nearest raw slot.
    expect(d.toRaw(3)).toBe(2); // "12 |+ 3" → before the +
    expect(d.toRaw(4)).toBe(3); // "12 +| 3" → after the +
  });
});

// ── Helpers ───────────────────────────────────────────────────────────────

describe("helpers", () => {
  it("formatAmountRaw is exact at the ceiling", () => {
    expect(formatAmountRaw(MONEY_CEILING, de)).toBe("90.071.992.547.409,91");
    expect(formatAmountRaw(-5, de)).toBe("-0,05");
    expect(formatAmountRaw(123456, en)).toBe("1,234.56");
  });

  it("prettyExpression writes + − × : with a sign as −", () => {
    expect(prettyExpression("-3*4/2-1+")).toBe("−3 × 4 : 2 − 1 +");
  });

  it("tidyExpression keeps the caret between the same characters", () => {
    expect(tidyExpression("+12++3", 4, de)).toMatchObject({
      raw: "12+3",
      caret: 3,
      droppedStartOp: true,
    });
    expect(tidyExpression("-5", 2, de)).toMatchObject({
      raw: "5",
      caret: 1,
      droppedMinus: true,
    });
    expect(tidyExpression("-5", 2, deNeg)).toMatchObject({
      raw: "-5",
      caret: 2,
    });
  });
});

describe("A negative where negatives are off", () => {
  it("settles to itself, so the field shows the problem, never a silent plus", () => {
    for (const t of ["-5", "−5", "-0,005"]) {
      const r = settleMoney(t, de);
      expect(r.raw).toBe(t);
      expect(r.eval.issue?.key).toBe("moneyNegative");
    }
    expect(settleMoney("5-3", de)).toMatchObject({ minor: 200, raw: "2,00" });
  });

  it("keeps a leading sign in front of an expression", () => {
    const r = settleMoney("-5+10", de);
    expect(r.minor).toBe(500);
    expect(r.minor).toBe(evaluateMoney("-5+10", de).minor);
  });

  it("a space after the leading sign settles like the server read", () => {
    for (const t of ["- 5+10", "–5 + 10", "− 5 + 10"]) expect(settleMoney(t, de).minor, t).toBe(500);
  });
});

describe("the working reads like the result beside it", () => {
  it("groups thousands and pads a short decimal; whole amounts and factors stay as typed", () => {
    expect(settleMoney("123456,78+250,5", de).expression).toBe("123.456,78 + 250,50");
    expect(settleMoney("1234567,89+24,60", de).expression).toBe("1.234.567,89 + 24,60");
    expect(settleMoney("2+3", de).expression).toBe("2 + 3");
    expect(settleMoney("3*4,5", de).expression).toBe("3 × 4,5");
  });
});

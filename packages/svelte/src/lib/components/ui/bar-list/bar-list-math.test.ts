// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  ROOMS,
  roomFor,
  rulerOf,
  settled,
  signed,
  widthOf,
} from "./bar-list-math.js";

const lengths = (values: number[], min?: number, max?: number) => {
  const ruler = rulerOf(values, min, max);
  return values.map((n) => ruler.lengthOf(n));
};

describe("rulerOf", () => {
  it("all above zero: zero at the start, the largest is all of it", () => {
    expect(rulerOf([50, 100])).toMatchObject({ zero: 0, sides: "above" });
    expect(lengths([50, 100])).toEqual([0.5, 1]);
  });

  it("all below zero: zero at the end", () => {
    expect(rulerOf([-50, -100])).toMatchObject({ zero: 1, sides: "below" });
    expect(lengths([-50, -100])).toEqual([0.5, 1]);
  });

  it("mixed: one measure on both sides of zero", () => {
    const ruler = rulerOf([-100, 300]);
    expect(ruler.sides).toBe("both");
    expect(ruler.zero).toBeCloseTo(0.25);
    expect(ruler.lengthOf(300)).toBeCloseTo(0.75);
    expect(ruler.lengthOf(100)).toBe(ruler.lengthOf(-100));
  });

  it("all zero, or nothing: no length and no side below", () => {
    expect(rulerOf([0, 0])).toMatchObject({ zero: 0, sides: "above" });
    expect(lengths([0, 0])).toEqual([0, 0]);
    expect(rulerOf([])).toMatchObject({ zero: 0, sides: "above" });
  });

  it("a missing figure has no length and moves nothing", () => {
    expect(lengths([Number.NaN, 100, Number.POSITIVE_INFINITY])).toEqual([
      0, 1, 0,
    ]);
  });

  it("min and max widen the ruler, and a value past them does too", () => {
    expect(lengths([100], undefined, 200)).toEqual([0.5]);
    expect(rulerOf([100], -100)).toMatchObject({ zero: 0.5, sides: "both" });
    expect(lengths([400], undefined, 200)).toEqual([1]);
    expect(rulerOf([-300, 100], -100, 100).zero).toBeCloseTo(0.75);
  });

  it("zero stays on the ruler, whatever the ends say", () => {
    expect(rulerOf([100], 50).zero).toBe(0);
    expect(lengths([100], 50)).toEqual([1]);
    expect(rulerOf([-100], undefined, -50).zero).toBe(1);
    expect(lengths([100], Number.NaN, Number.NaN)).toEqual([1]);
  });

  it("holds for tiny and for huge amounts", () => {
    expect(lengths([Number.MIN_VALUE, 0])).toEqual([1, 0]);
    expect(lengths([Number.MAX_VALUE, -Number.MAX_VALUE])).toEqual([0.5, 0.5]);
    const [cent] = lengths([1, 1_000_000_000]);
    expect(cent).toBeGreaterThan(0);
    expect(cent).toBeLessThan(1e-8);
  });
});

describe("signed", () => {
  it("writes the true minus for the hyphen", () => {
    expect(signed(-5, String)).toBe("\u22125");
    expect(signed(-5, (n) => `EUR ${n}.00`)).toBe("EUR \u22125.00");
    expect(signed(5, (n) => `A-Z ${n}`)).toBe("A-Z 5");
  });

  it("leaves the hyphens of words alone", () => {
    expect(signed(-5, (n) => `CO2-eq ${n}`)).toBe("CO2-eq \u22125");
    expect(signed(-5, (n) => `${Math.abs(n)} h under-plan`)).toBe(
      "5 h under-plan",
    );
  });

  it.each([
    ["en", "EUR", "\u2212\u20ac5.00"],
    ["de", "EUR", "\u22125,00\u00a0\u20ac"],
    ["de-CH", "CHF", "CHF\u22125.00"],
    ["en", "CHF", "\u2212CHF\u00a05.00"],
    ["nl", "EUR", "\u20ac\u00a0\u22125,00"],
    ["en-CA", "USD", "\u2212US$5.00"],
  ])("finds the minus of %s %s", (locale, currency, text) => {
    const numbers = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
    });
    expect(signed(-5, (n) => numbers.format(n))).toBe(text);
  });

  it("what prints as zero is zero: no sign and no length", () => {
    const euros = new Intl.NumberFormat("en", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    });
    const write = (n: number) => euros.format(n);
    for (const n of [-0.4, 0.4, 0.3 - 0.1 - 0.2]) {
      expect(signed(n, write)).toBe("\u20ac0");
      expect(settled(n, write)).toBe(0);
    }
    expect(settled(-0.6, write)).toBe(-0.6);
    // Words without a digit say nothing about zero.
    expect(settled(3, () => "some")).toBe(3);
    expect(settled(Number.NaN, write)).toBeNaN();
  });

  it("zero has no sign", () => {
    const numbers = new Intl.NumberFormat("en");
    expect(signed(-0, (n) => numbers.format(n))).toBe("0");
  });
});

describe("roomFor", () => {
  it("asks for more room as the figures grow", () => {
    expect(roomFor(7, 0)).toBe(12);
    expect(roomFor(7, 3)).toBe(14);
    expect(roomFor(11, 4)).toBe(16);
    expect(roomFor(13, 12)).toBe(20);
  });

  it("counts a wide character as two digits", () => {
    expect(widthOf("12\u5104")).toBe(4);
    expect(widthOf("\u22121,240")).toBe(6);
  });

  it("ends at the widest room", () => {
    expect(roomFor(40, 80)).toBe(ROOMS.at(-1));
  });
});

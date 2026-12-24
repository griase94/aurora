// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  inkStep,
  LIGHTEST_INK,
  measure,
  percentOf,
  roundShares,
  snap,
  warnShare,
} from "./meter-math.js";
import { around, decimalOf, quieten, textOf } from "./readout.js";

describe("measure: a goal", () => {
  it.each([
    [0, "empty", "none"],
    [0.01, "partial", "part"],
    [18, "partial", "part"],
    [23.99, "partial", "part"],
    [24, "full", "all"],
    [30, "full", "all"],
  ] as const)("%d of 24 is %s", (value, status, fill) => {
    expect(measure(value, 24)).toMatchObject({ status, fill, whole: true });
  });

  it("has no mark", () => {
    expect(measure(18, 24).notch).toBeUndefined();
  });
});

describe("measure: a limit", () => {
  it.each([
    [0, "clear"],
    [39_999, "clear"],
    [40_000, "near"],
    [49_999, "near"],
    [50_000, "reached"],
    [50_001, "over"],
  ] as const)("%d of 50000 is %s", (value, status) => {
    expect(measure(value, 50_000, "limit").status).toBe(status);
  });

  it("warns exactly at the mark, whatever the fractions do", () => {
    // 0.7 * 110 is 76.99999999999999, and 77 / 110 may fall short of 0.7.
    for (const max of [10, 30, 90, 110, 330, 70])
      expect(measure((max * 7) / 10, max, "limit", "early").status).toBe(
        "near",
      );
  });

  it("cuts the bar at the warning, and past the limit at the limit", () => {
    expect(measure(10, 50, "limit").notch).toBe(0.8);
    expect(measure(50, 50, "limit", "late").notch).toBe(0.9);
    expect(measure(100, 50, "limit").notch).toBe(0.5);
  });
});

describe("sums of fractions", () => {
  it("a hair past the whole is the whole, a hair short of it too", () => {
    expect(measure(0.1 + 0.2, 0.3, "limit").status).toBe("reached");
    expect(measure(0.7 + 0.1, 0.8)).toMatchObject({
      status: "full",
      fill: "all",
      share: 1,
    });
    expect(percentOf(0.7 + 0.1, 0.8)).toEqual({ percent: 100, little: false });
    expect(snap(0.1 + 0.2, 0.3)).toBe(0.3);
    expect(snap(5, Number.POSITIVE_INFINITY)).toBe(5);
  });

  it("one cent on ten million is still one cent", () => {
    expect(measure(1_000_000_001, 1_000_000_000, "limit").status).toBe("over");
    expect(measure(999_999_999, 1_000_000_000).status).toBe("partial");
  });
});

describe("measure: a whole that is none", () => {
  it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY])(
    "a max of %d leaves the bar empty",
    (max) => {
      for (const meaning of ["goal", "limit"] as const)
        expect(measure(5, max, meaning)).toMatchObject({
          whole: false,
          share: 0,
          fill: "none",
          notch: undefined,
        });
    },
  );

  it("something against an allowance of nothing is over", () => {
    expect(measure(5, 0, "limit").status).toBe("over");
    expect(measure(0, 0, "limit").status).toBe("clear");
  });

  it.each([-3, Number.NaN])("a value of %d is an empty bar", (value) => {
    expect(measure(value, 24)).toMatchObject({ status: "empty", share: 0 });
  });
});

describe("warnShare", () => {
  it("takes a name or a share, and regular for one out of range", () => {
    expect(warnShare("early")).toBe(0.7);
    expect(warnShare("regular")).toBe(0.8);
    expect(warnShare("late")).toBe(0.9);
    expect(warnShare(0.55)).toBe(0.55);
    for (const n of [0, 1, 80, -1, Number.NaN]) expect(warnShare(n)).toBe(0.8);
  });
});

describe("percentOf", () => {
  it.each([
    [0, 100, 0, false],
    [0.4, 100, 0, true],
    [1, 100, 1, false],
    [29, 100, 29, false],
    [0.29, 1, 29, false],
    [99.6, 100, 99, false],
    [99.9999999999, 100, 99, false],
    [100, 100, 100, false],
    [104.6, 100, 105, false],
    [-5, 100, -5, false],
  ])("%d of %d", (value, max, percent, little) => {
    expect(percentOf(value, max)).toEqual({ percent, little });
  });
});

describe("roundShares", () => {
  it("adds up to the units, the largest rests first", () => {
    expect(roundShares([1, 1, 1])).toEqual([34, 33, 33]);
    expect(roundShares([5240, 1860, 420])).toEqual([70, 25, 5]);
    expect(roundShares([9940, 40, 20])).toEqual([99, 0, 0]);
    expect(roundShares([9940, 0, 0])).toEqual([100, 0, 0]);
  });

  it("leaves nothing to a part of nothing", () => {
    expect(roundShares([3, 0, 1])).toEqual([75, 0, 25]);
    expect(roundShares([0, 0])).toEqual([0, 0]);
    expect(roundShares([])).toEqual([]);
    expect(roundShares([-4, 4, Number.NaN])).toEqual([0, 100, 0]);
  });
});

describe("inkStep", () => {
  it("goes from full ink to the lightest one that still shows", () => {
    expect(inkStep(0, 1)).toBe(100);
    expect([0, 1, 2, 3].map((i) => inkStep(i, 4))).toEqual([100, 85, 70, 55]);
    expect(inkStep(8, 9)).toBe(LIGHTEST_INK);
  });
});

describe("the words", () => {
  it("finds the figure where the message put it", () => {
    expect(around("1", (n) => `${n} of 10`)).toEqual({
      before: "",
      figure: "1",
      after: " of 10",
    });
    // The figure's own digits occur earlier in the text.
    const back = around("1", (n) => `10 \u306e\u3046\u3061 ${n}`);
    expect(back.before).toBe("10 \u306e\u3046\u3061 ");
    expect(textOf(back)).toBe("10 \u306e\u3046\u3061 1");
    expect(around("6", () => "enough").figure).toBe("enough");
    const twice = around("6", (n) => `${n} left, only ${n}`);
    expect(twice).toEqual({ before: "", figure: "6", after: " left, only 6" });
  });

  it.each([
    ["41.200\u00a0\u20ac", ",", "", "41.200", "\u00a0\u20ac"],
    ["1.234,50\u00a0\u20ac", ",", "", "1.234", ",50\u00a0\u20ac"],
    ["\u20ac41,200", ".", "\u20ac", "41,200", ""],
    ["\u2212\u20ac5", ".", "", "\u2212\u20ac5", ""],
    ["\u22125\u00a0\u20ac", ",", "", "\u22125", "\u00a0\u20ac"],
    ["82%", ".", "", "82", "%"],
    ["<1%", ".", "", "<1", "%"],
    ["18", ".", "", "18", ""],
    ["none", ".", "", "none", ""],
  ])("quietens %s", (text, decimal, lead, main, rest) => {
    expect(quieten(text, decimal)).toEqual({ lead, main, rest });
  });

  it("knows the locale's decimal separator", () => {
    expect(decimalOf("en")).toBe(".");
    expect(decimalOf("de-DE")).toBe(",");
  });
});

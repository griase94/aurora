// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_TABLE_DURATION_STYLE,
  formatDuration,
  formatDurationToParts,
  readDurationText,
  type DurationTextOptions,
} from "./duration";

const plain = (s: string) =>
  s.replace(/[\u00a0\u2009\u202f]/g, " ").replace(/[\u200e\u200f\u061c]/g, "");

// [locale, style/width, 450 minutes]
const UNITS: Array<[string, "long" | "short" | "narrow", string]> = [
  ["en", "long", "7 hours, 30 minutes"],
  ["en", "short", "7 hr, 30 min"],
  ["en", "narrow", "7h 30m"],
  ["de", "long", "7 Stunden, 30 Minuten"],
  ["de", "short", "7 Std., 30 Min."],
  ["fr", "long", "7 heures et 30 minutes"],
  ["fr", "short", "7 h et 30 min"],
  ["ar", "long", "7 ساعات و30 دقيقة"],
  ["ar", "short", "7 س و30 د"],
  ["ja", "long", "7 時間 30 分"],
  ["ja", "narrow", "7h30m"],
];

const intl = Intl as unknown as Record<string, unknown>;
const NATIVE = intl.DurationFormat;

for (const mode of [
  "with Intl.DurationFormat",
  "without Intl.DurationFormat",
] as const) {
  describe(`formatDuration ${mode}`, () => {
    afterEach(() => {
      intl.DurationFormat = NATIVE;
    });
    const setUp = () => {
      if (mode === "without Intl.DurationFormat") delete intl.DurationFormat;
    };

    it("has the runtime it claims", () => {
      setUp();
      expect(typeof intl.DurationFormat).toBe(
        mode === "with Intl.DurationFormat" ? "function" : "undefined",
      );
    });

    for (const [locale, width, text] of UNITS) {
      it(`${locale} ${width}: ${text}`, () => {
        setUp();
        expect(
          plain(formatDuration(450, "minute", { locale, unitDisplay: width })),
        ).toBe(text);
      });
    }

    it("leaves zero units out and writes zero as minutes", () => {
      setUp();
      expect(formatDuration(420, "minute", { locale: "en" })).toBe("7 hr");
      expect(formatDuration(45, "minute", { locale: "en" })).toBe("45 min");
      expect(formatDuration(0, "minute", { locale: "en" })).toBe("0 min");
      expect(formatDuration(3725, "second", { locale: "en" })).toBe(
        "1 hr, 2 min, 5 sec",
      );
      expect(
        formatDuration(3725, "second", { locale: "en", granularity: "minute" }),
      ).toBe("1 hr, 2 min");
    });

    it("signs a negative duration once, at the front", () => {
      setUp();
      expect(formatDuration(-90, "minute", { locale: "en" })).toBe(
        "-1 hr, 30 min",
      );
      expect(
        formatDuration(90, "minute", { locale: "en", signDisplay: "always" }),
      ).toBe("+1 hr, 30 min");
      expect(
        formatDuration(-90, "minute", { locale: "en", style: "clock" }),
      ).toBe("-1:30");
    });

    it("gives parts with numbers, units and a sign", () => {
      setUp();
      const parts = formatDurationToParts(-450, "minute", { locale: "en" });
      expect(parts[0]).toEqual({ type: "sign", value: "-" });
      expect(
        parts.filter((p) => p.type === "integer").map((p) => p.value),
      ).toEqual(["7", "30"]);
      expect(
        parts.filter((p) => p.type === "unit").map((p) => p.value),
      ).toEqual(["hr", "min"]);
    });
  });
}

describe("the clock and decimal styles", () => {
  it("clock: hours pass 24, minutes two digits", () => {
    expect(
      formatDuration(450, "minute", { locale: "en", style: "clock" }),
    ).toBe("7:30");
    expect(
      formatDuration(2165, "minute", { locale: "de", style: "clock" }),
    ).toBe("36:05");
    expect(
      formatDuration(3725, "second", { locale: "en", style: "clock" }),
    ).toBe("1:02:05");
    expect(
      formatDuration(450, "minute", { locale: "ar-EG", style: "clock" }),
    ).toBe("٧:٣٠");
  });
  it("decimal: hours with the locale's separator", () => {
    expect(
      plain(formatDuration(450, "minute", { locale: "en", style: "decimal" })),
    ).toBe("7.5 hr");
    expect(
      plain(formatDuration(450, "minute", { locale: "de", style: "decimal" })),
    ).toBe("7,5 Std.");
    expect(
      formatDuration(445, "minute", {
        locale: "en",
        style: "decimal",
        unitDisplay: "narrow",
      }),
    ).toBe("7.42h");
  });
  it("a table's default form is clock, a default the caller replaces", () => {
    expect(DEFAULT_TABLE_DURATION_STYLE).toBe("clock");
  });
});

describe("readDurationText", () => {
  const o = (x: Partial<DurationTextOptions> = {}): DurationTextOptions => ({
    locale: "en",
    style: "units",
    words: { hour: [], minute: [] },
    ...x,
  });
  const minutes = (t: string, x: Partial<DurationTextOptions> = {}) => {
    const r = readDurationText(t, o(x));
    return r.kind === "duration" ? r.minutes : r;
  };

  const TABLE: Array<[string, number]> = [
    ["7:30", 450],
    ["7.5", 450],
    ["7,5", 450],
    ["7h30", 450],
    ["7 h 30 min", 450],
    ["7h", 420],
    ["450m", 450],
    ["90 min", 90],
    ["0:45", 45],
    ["7", 420],
    ["36", 2160],
    ["730", 450],
    ["1230", 750],
    ["36:00", 2160],
    ["٧:٣٠", 450],
    ["７,５", 450],
    [",5", 30],
  ];
  for (const [t, m] of TABLE)
    it(`"${t}" → ${m} min`, () => {
      expect(minutes(t)).toBe(m);
      expect(minutes(t, { locale: "de" })).toBe(m);
    });

  it("reads the unit words it is given", () => {
    expect(
      minutes("7 Std. 30", {
        locale: "de",
        words: { hour: ["Std", "Stunden"], minute: ["Min"] },
      }),
    ).toBe(450);
    expect(
      minutes("2 Stunden", {
        locale: "de",
        words: { hour: ["Std", "Stunden"], minute: ["Min"] },
      }),
    ).toBe(120);
    expect(minutes("7 days")).toMatchObject({
      kind: "problem",
      reason: "unknown",
    });
  });

  it("refuses what it cannot read", () => {
    for (const t of ["790", "7:75", "12345", "7h75", "x"])
      expect(minutes(t), t).toMatchObject({
        kind: "problem",
        reason: "unknown",
      });
  });

  it("ghosts a separator still being typed", () => {
    expect(readDurationText("7:", o())).toEqual({
      kind: "partial",
      ghost: "00",
    });
    expect(readDurationText("7,", o())).toEqual({
      kind: "partial",
      ghost: "0",
    });
    expect(readDurationText("  ", o())).toEqual({ kind: "empty" });
  });

  it("reads a minus only where the field allows negatives", () => {
    expect(minutes("-1:30")).toMatchObject({
      kind: "problem",
      reason: "negative",
    });
    expect(minutes("-1:30", { min: -600 })).toBe(-90);
    expect(minutes("−1:30", { min: -600 })).toBe(-90);
  });

  it("holds min, max and step with suggestions", () => {
    expect(readDurationText("7:07", o({ step: 15 }))).toEqual({
      kind: "problem",
      reason: "step",
      suggestions: [420, 435],
    });
    expect(readDurationText("0:10", o({ min: 15 }))).toEqual({
      kind: "problem",
      reason: "min",
      suggestions: [15],
    });
    expect(readDurationText("30", o({ max: 1440 }))).toEqual({
      kind: "problem",
      reason: "max",
      suggestions: [1440],
    });
  });

  it("writes the reading in the style asked for", () => {
    expect(
      readDurationText("7,5", o({ locale: "de", style: "clock" })),
    ).toEqual({
      kind: "duration",
      minutes: 450,
      display: "7:30",
    });
  });
});

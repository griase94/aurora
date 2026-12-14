// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  dayPeriodsOf,
  formatPlainTime,
  hourCycleOf,
  isValidPlainTime,
  minutesToPlainTime,
  nextOccurrence,
  parseTimeText,
  plainTimeToMinutes,
  readTimeText,
  snapToStep,
  stepPlainTime,
  toAsciiDigits,
  type TimeTextOptions,
  type TimeWords,
} from "./time";

/** Intl writes some spaces as no-break or narrow no-break spaces; their choice moves between ICU versions. */
const plain = (s: string) => s.replace(/[\u00a0\u2009\u202f]/g, " ");

const NO_WORDS: TimeWords = {
  noon: [],
  midnight: [],
  am: [],
  pm: [],
  hourSuffix: [],
};
const EN_WORDS: TimeWords = {
  noon: ["noon"],
  midnight: ["midnight"],
  am: ["a.m."],
  pm: ["p.m."],
  hourSuffix: ["o'clock"],
};
const DE_WORDS: TimeWords = {
  noon: ["Mittag"],
  midnight: ["Mitternacht"],
  am: ["vorm."],
  pm: ["nachm."],
  hourSuffix: ["Uhr"],
};

const opts = (o: Partial<TimeTextOptions> = {}): TimeTextOptions => ({
  locale: "en-US",
  hourCycle: 24,
  words: EN_WORDS,
  ...o,
});

function value(text: string, o: Partial<TimeTextOptions> = {}) {
  return parseTimeText(text, opts(o));
}

describe("hourCycleOf", () => {
  afterEach(() => vi.restoreAllMocks());

  const expected = (l: string) => {
    const c = new Intl.DateTimeFormat(l, { hour: "numeric" }).resolvedOptions()
      .hourCycle;
    return c === "h11" || c === "h12" ? 12 : 24;
  };
  const LOCALES = [
    "en-US",
    "en-GB",
    "de-DE",
    "ja-JP",
    "ar-EG",
    "hi-IN",
    "ko-KR",
  ];

  it("is the locale's own cycle, as Intl in Node says", () => {
    for (const l of LOCALES) expect(hourCycleOf(l), l).toBe(expected(l));
    expect(hourCycleOf("en-US")).toBe(12);
    expect(hourCycleOf("de-DE")).toBe(24);
  });

  it("is 24 for an invalid locale", () => {
    expect(hourCycleOf("not a locale")).toBe(24);
  });

  it("reads the older accessor, then the resolved format, when getHourCycles is missing", () => {
    const proto = Intl.Locale.prototype as unknown as Record<string, unknown>;
    if ("getHourCycles" in proto)
      vi.spyOn(
        proto as { getHourCycles: () => unknown },
        "getHourCycles",
      ).mockReturnValue(undefined);
    // Unseen locales: the cache would otherwise answer.
    expect(hourCycleOf("en-CA")).toBe(expected("en-CA"));
    if (Object.getOwnPropertyDescriptor(Intl.Locale.prototype, "hourCycles"))
      vi.spyOn(
        proto as { readonly hourCycles: unknown },
        "hourCycles",
        "get",
      ).mockReturnValue(undefined);
    expect(hourCycleOf("en-AU")).toBe(expected("en-AU"));
    expect(hourCycleOf("de-AT")).toBe(24);
    expect(hourCycleOf("ko")).toBe(12);
  });
});

describe("dayPeriodsOf", () => {
  for (const l of ["en", "ko", "ja", "ar", "de-DE", "hi-IN"]) {
    it(`${l}: what Intl writes at 09:00 and 21:00`, () => {
      const f = new Intl.DateTimeFormat(l, {
        hour: "numeric",
        hourCycle: "h12",
        timeZone: "UTC",
      });
      const at = (h: number) =>
        f
          .formatToParts(new Date(Date.UTC(2000, 0, 1, h)))
          .find((p) => p.type === "dayPeriod")!.value;
      expect(dayPeriodsOf(l)).toEqual({ am: at(9), pm: at(21) });
    });
  }
  it("knows ko and ja words", () => {
    expect(dayPeriodsOf("ko-KR")).toEqual({ am: "오전", pm: "오후" });
    expect(dayPeriodsOf("ja-JP")).toEqual({ am: "午前", pm: "午後" });
  });
});

describe("wall-time arithmetic", () => {
  it("validates", () => {
    for (const ok of ["00:00", "09:30", "23:59", "23:59:59"])
      expect(isValidPlainTime(ok)).toBe(true);
    for (const no of ["24:00", "9:30", "12:60", "", "12:00:60", "12:00Z"])
      expect(isValidPlainTime(no)).toBe(false);
  });

  it("counts minutes and wraps with the days crossed", () => {
    expect(plainTimeToMinutes("09:30:45")).toBe(570);
    expect(minutesToPlainTime(1500)).toEqual({ time: "01:00", dayShift: 1 });
    expect(minutesToPlainTime(-60)).toEqual({ time: "23:00", dayShift: -1 });
    expect(stepPlainTime("23:45", 30)).toEqual({ time: "00:15", dayShift: 1 });
    expect(stepPlainTime("00:10", -15)).toEqual({
      time: "23:55",
      dayShift: -1,
    });
  });

  it("snaps to the step marks either side, null on a step", () => {
    expect(snapToStep("09:07", 15)).toEqual({ lower: "09:00", upper: "09:15" });
    expect(snapToStep("09:15", 15)).toBeNull();
    expect(snapToStep("23:50", 15)).toEqual({ lower: "23:45", upper: "00:00" });
  });

  it("finds the next occurrence", () => {
    expect(nextOccurrence("07:00", "22:00")).toEqual({
      time: "07:00",
      nextDay: true,
    });
    expect(nextOccurrence("23:00", "22:00")).toEqual({
      time: "23:00",
      nextDay: false,
    });
    expect(nextOccurrence("22:00", "22:00").nextDay).toBe(true);
  });

  it("formats in the cycle and numbering asked for", () => {
    expect(formatPlainTime("21:30", { locale: "de-DE", hourCycle: 24 })).toBe(
      "21:30",
    );
    expect(
      plain(formatPlainTime("21:30", { locale: "en-US", hourCycle: 12 })),
    ).toBe("9:30 PM");
    expect(
      formatPlainTime("09:05:07", {
        locale: "en-GB",
        hourCycle: 24,
        granularity: "second",
      }),
    ).toBe("09:05:07");
    expect(
      formatPlainTime("21:30", { locale: "ko-KR", hourCycle: 12 }),
    ).toContain("오후");
    expect(
      formatPlainTime("21:30", {
        locale: "ar-EG",
        hourCycle: 24,
        numbering: "latn",
      }),
    ).toMatch(/21:30/);
  });
});

describe("toAsciiDigits", () => {
  it("reads Arabic-Indic, extended Arabic-Indic and full-width digits", () => {
    expect(toAsciiDigits("٠١٢٣٤٥٦٧٨٩")).toBe("0123456789");
    expect(toAsciiDigits("۰۱۲۳۴۵۶۷۸۹")).toBe("0123456789");
    expect(toAsciiDigits("０１２３：４５")).toBe("0123:45");
  });
});

describe("readTimeText: the grammar", () => {
  // [typed, 24 h value, 12 h value]
  const TABLE: Array<[string, string, string]> = [
    ["9", "09:00", "09:00"],
    ["930", "09:30", "09:30"],
    ["0930", "09:30", "09:30"],
    ["9:30", "09:30", "09:30"],
    ["9.30", "09:30", "09:30"],
    ["9,30", "09:30", "09:30"],
    ["9h30", "09:30", "09:30"],
    ["9 30", "09:30", "09:30"],
    ["2130", "21:30", "21:30"],
    ["21", "21:00", "21:00"],
    ["9p", "21:00", "21:00"],
    ["9pm", "21:00", "21:00"],
    ["9 p.m.", "21:00", "21:00"],
    ["9a", "09:00", "09:00"],
    ["12am", "00:00", "00:00"],
    ["12pm", "12:00", "12:00"],
    ["9 PM", "21:00", "21:00"],
    ["noon", "12:00", "12:00"],
    ["midnight", "00:00", "00:00"],
    ["٩:٣٠", "09:30", "09:30"],
    ["۲۱۳۰", "21:30", "21:30"],
    ["２１：３０", "21:30", "21:30"],
  ];
  for (const [typed, h24, h12] of TABLE) {
    it(`"${typed}" → ${h24} (24 h), ${h12} (12 h)`, () => {
      expect(value(typed)).toBe(h24);
      expect(value(typed, { hourCycle: 12 })).toBe(h12);
    });
  }

  it("reads the locale's day periods on either side, with no words given", () => {
    expect(
      value("오후 9", { locale: "ko-KR", hourCycle: 12, words: NO_WORDS }),
    ).toBe("21:00");
    expect(
      value("9 오후", { locale: "ko-KR", hourCycle: 12, words: NO_WORDS }),
    ).toBe("21:00");
    expect(
      value("午後9時", { locale: "ja-JP", hourCycle: 24, words: NO_WORDS }),
    ).toBe("21:00");
    expect(
      value("午前9時30分", { locale: "ja-JP", hourCycle: 24, words: NO_WORDS }),
    ).toBe("09:30");
    expect(
      value("٩ م", { locale: "ar-EG", hourCycle: 12, words: NO_WORDS }),
    ).toBe("21:00");
  });

  it("reads German words from the pack", () => {
    const de = { locale: "de-DE", words: DE_WORDS };
    expect(value("Mittag", de)).toBe("12:00");
    expect(value("Mitternacht", de)).toBe("00:00");
    expect(value("9 Uhr", de)).toBe("09:00");
    expect(value("9.30 Uhr", de)).toBe("09:30");
    expect(value("3 nachm.", de)).toBe("15:00");
  });

  it("ghosts what is still being typed", () => {
    expect(readTimeText("9", opts())).toEqual({
      kind: "partial",
      ghost: ":00",
      progress: 0.5,
    });
    expect(readTimeText("9:", opts())).toMatchObject({
      kind: "partial",
      ghost: "00",
    });
    expect(readTimeText("9:3", opts())).toMatchObject({
      kind: "partial",
      ghost: "0",
    });
    expect(readTimeText("093", opts())).toMatchObject({
      kind: "partial",
      ghost: "0",
    });
    expect(readTimeText("", opts())).toEqual({ kind: "empty" });
  });

  it("ghosts a two-digit start of a three-digit time", () => {
    expect(readTimeText("93", opts())).toEqual({
      kind: "partial",
      ghost: "0",
      progress: 0.75,
    });
    expect(value("93")).toBe("09:30");
    expect(readTimeText("97", opts())).toMatchObject({ reason: "impossible" });
  });

  it("refuses the impossible", () => {
    for (const t of ["25", "9:75", "9:7", "13am", "2500"])
      expect(readTimeText(t, opts()), t).toMatchObject({
        kind: "problem",
        reason: "impossible",
      });
    expect(readTimeText("banana", opts())).toMatchObject({
      kind: "problem",
      reason: "unknown",
    });
  });

  it("reads 24:00 only as an end of day", () => {
    expect(readTimeText("24", opts())).toMatchObject({ kind: "partial" });
    expect(readTimeText("24:00", opts())).toEqual({
      kind: "problem",
      reason: "impossible",
      suggestions: ["00:00"],
    });
    expect(readTimeText("24:00", opts({ allowEndOfDay: true }))).toEqual({
      kind: "time",
      value: "00:00",
      nextDay: true,
      display: "24:00",
    });
  });

  it("never snaps an off-step time in silence", () => {
    expect(readTimeText("9:07", opts({ step: 15 }))).toEqual({
      kind: "problem",
      reason: "step",
      suggestions: ["09:00", "09:15"],
    });
    expect(value("9:15", { step: 15 })).toBe("09:15");
  });

  it("holds min and max", () => {
    expect(readTimeText("7", opts({ min: "08:00" }))).toMatchObject({
      kind: "partial",
    });
    expect(readTimeText("7:00", opts({ min: "08:00" }))).toEqual({
      kind: "problem",
      reason: "min",
      suggestions: ["08:00"],
    });
    expect(readTimeText("23:00", opts({ max: "22:00" }))).toMatchObject({
      reason: "max",
    });
  });

  it("reads an end relative to a start: period and next day", () => {
    expect(readTimeText("6:00", opts({ relativeTo: "22:00" }))).toMatchObject({
      kind: "time",
      value: "06:00",
      nextDay: true,
    });
    // 12 h: "5" after 13:00 means 5 PM, after 22:00 means 5 AM tomorrow.
    expect(value("5", { hourCycle: 12, relativeTo: "13:00" })).toBe("17:00");
    expect(
      readTimeText("5:00", opts({ hourCycle: 12, relativeTo: "22:00" })),
    ).toMatchObject({
      value: "05:00",
      nextDay: true,
    });
    expect(value("5", { hourCycle: 24, relativeTo: "13:00" })).toBe("05:00");
  });

  it("writes the reading in the locale's form", () => {
    const r = readTimeText("2130", opts({ hourCycle: 12 }));
    expect(r.kind === "time" && plain(r.display)).toBe("9:30 PM");
    const k = readTimeText(
      "2130",
      opts({ locale: "ko-KR", hourCycle: 12, words: NO_WORDS }),
    );
    expect(k.kind === "time" && k.display).toContain("오후");
  });

  it("reads seconds only at second granularity", () => {
    expect(value("9:30:15", { granularity: "second" })).toBe("09:30:15");
    expect(value("093015", { granularity: "second" })).toBe("09:30:15");
    expect(readTimeText("9:30:15", opts())).toMatchObject({
      reason: "unknown",
    });
  });

  it("parseTimeText equals readTimeText's value for every row, completion included", () => {
    for (const [typed] of TABLE) {
      const r = readTimeText(typed, opts());
      const full =
        r.kind === "partial" ? readTimeText(typed + r.ghost, opts()) : r;
      expect(full.kind, typed).toBe("time");
      expect(parseTimeText(typed, opts())).toBe(
        full.kind === "time" ? full.value : null,
      );
    }
    expect(parseTimeText("25", opts())).toBeNull();
    expect(parseTimeText("9:07", opts({ step: 15 }))).toBeNull();
  });
});

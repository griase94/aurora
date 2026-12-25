// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  comparePeriods,
  formatPeriod,
  parsePeriod,
  periodOf,
  periodRange,
  periodsOfYear,
  shiftPeriod,
} from "./period";

describe("parsePeriod", () => {
  it("reads a month, a quarter and a year", () => {
    expect(parsePeriod("2026-03")).toEqual({
      unit: "month",
      year: 2026,
      index: 3,
    });
    expect(parsePeriod("2026-Q4")).toEqual({
      unit: "quarter",
      year: 2026,
      index: 4,
    });
    expect(parsePeriod("2026")).toEqual({ unit: "year", year: 2026, index: 1 });
  });

  it.each([
    "",
    null,
    undefined,
    "2026-00",
    "2026-13",
    "2026-Q0",
    "2026-Q5",
    "2026-q1",
    "2026-3",
    "26-03",
    "0000",
    "2026-03-01",
    " 2026",
  ])("reads nothing from %j", (text) => {
    expect(parsePeriod(text)).toBeNull();
  });
});

describe("shiftPeriod", () => {
  it.each([
    ["2025-12", 1, "2026-01"],
    ["2026-01", -1, "2025-12"],
    ["2026-05", 20, "2028-01"],
    ["2026-Q4", 1, "2027-Q1"],
    ["2026-Q1", -5, "2024-Q4"],
    ["2026", -26, "2000"],
    ["2026-05", 0, "2026-05"],
  ])("%s by %i is %s", (from, by, to) => {
    expect(shiftPeriod(from, by)).toBe(to);
  });

  it("stops at the first and the last year", () => {
    expect(shiftPeriod("0001-01", -1)).toBe("0001-01");
    expect(shiftPeriod("9999-Q4", 1)).toBe("9999-Q4");
    expect(shiftPeriod("9990", 50)).toBe("9999");
  });
});

describe("periodOf and periodRange", () => {
  it("find the period of a day", () => {
    expect(periodOf("2026-03-31", "quarter")).toBe("2026-Q1");
    expect(periodOf("2026-04-01", "quarter")).toBe("2026-Q2");
    expect(periodOf("2026-04-01", "month")).toBe("2026-04");
    expect(periodOf("2026-04-01", "year")).toBe("2026");
  });

  it("name the first and the last day, leap years included", () => {
    expect(periodRange("2028-02")).toEqual({
      start: "2028-02-01",
      end: "2028-02-29",
    });
    expect(periodRange("2026-02").end).toBe("2026-02-28");
    expect(periodRange("2026-Q2")).toEqual({
      start: "2026-04-01",
      end: "2026-06-30",
    });
    expect(periodRange("2026")).toEqual({
      start: "2026-01-01",
      end: "2026-12-31",
    });
  });
});

describe("comparePeriods", () => {
  it("is the order of the texts", () => {
    const sorted = [
      ...periodsOfYear(2025, "quarter"),
      ...periodsOfYear(2026, "quarter"),
    ];
    expect([...sorted].reverse().sort(comparePeriods)).toEqual(sorted);
    expect(comparePeriods("2026-09", "2026-10")).toBeLessThan(0);
    expect(comparePeriods("2026", "2026")).toBe(0);
  });

  it("refuses two units", () => {
    expect(() => comparePeriods("2026-01", "2026-Q1")).toThrow(RangeError);
  });
});

describe("formatPeriod", () => {
  it("writes it in the locale", () => {
    expect(formatPeriod("2026-03", "en")).toBe("March 2026");
    expect(formatPeriod("2026-03", "de-DE")).toBe("März 2026");
    expect(formatPeriod("2026-03", "en", { form: "short" })).toBe("Mar");
    expect(formatPeriod("2026-Q1", "en")).toBe("Q1 2026");
    expect(formatPeriod("2026-Q1", "en", { form: "short" })).toBe("Q1");
    expect(formatPeriod("2026", "de-DE")).toBe("2026");
  });

  it("takes the words of a quarter", () => {
    expect(
      formatPeriod("2026-Q1", "de-DE", {
        quarter: ({ quarter, year }) => `${quarter}. Quartal ${year}`,
      }),
    ).toBe("1. Quartal 2026");
  });

  it("stays Gregorian in a locale with another calendar", () => {
    expect(formatPeriod("2026", "th-TH-u-nu-latn")).toContain("2026");
  });
});

it("throws on a text that is no period", () => {
  for (const use of [
    () => shiftPeriod("March", 1),
    () => periodRange("2026-13"),
    () => formatPeriod("", "en"),
    () => periodOf("2026-13-01", "month"),
  ])
    expect(use).toThrow(RangeError);
});

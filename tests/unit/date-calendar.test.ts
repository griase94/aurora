/**
 * Calendar arithmetic on ISO strings and the year a person leaves out.
 * Every "today" is injected; nothing reads the wall clock.
 */
import { describe, it, expect } from "vitest";
import {
  addDays,
  addMonths,
  addYears,
  dayExists,
  daysBetween,
  daysInMonth,
  defaultDirection,
  inferDay,
  inferDayMonth,
  inferYear,
  resolveWeekday,
  weekdayOf,
} from "@aurora/svelte/date";

describe("addDays", () => {
  it("crosses month, year and leap-day boundaries", () => {
    expect(addDays("2026-09-30", 1)).toBe("2026-10-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDays("2026-03-29", -30)).toBe("2026-02-27");
  });

  it("ignores daylight-saving changes (the date has no zone)", () => {
    expect(addDays("2026-03-28", 1)).toBe("2026-03-29");
    expect(addDays("2026-03-29", 1)).toBe("2026-03-30");
    expect(addDays("2026-10-25", 1)).toBe("2026-10-26");
  });
});

describe("addMonths / addYears clamp to the month's last day", () => {
  it("clamps 31.03. minus one month to the end of February", () => {
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
    expect(addMonths("2028-03-31", -1)).toBe("2028-02-29");
  });

  it("clamps 31.01. plus one month and 31.05. minus one", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-05-31", -1)).toBe("2026-04-30");
  });

  it("crosses years in both directions", () => {
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
    expect(addMonths("2026-01-15", -1)).toBe("2025-12-15");
    expect(addMonths("2026-01-15", -13)).toBe("2024-12-15");
  });

  it("moves 29.02. to 28.02. in a common year", () => {
    expect(addYears("2028-02-29", 1)).toBe("2029-02-28");
    expect(addYears("2028-02-29", -4)).toBe("2024-02-29");
  });
});

describe("weekdayOf / daysBetween / daysInMonth / dayExists", () => {
  it("names known weekdays (0 = Sunday)", () => {
    expect(weekdayOf("2026-09-27")).toBe(0);
    expect(weekdayOf("2026-09-28")).toBe(1);
    expect(weekdayOf("2026-09-30")).toBe(3);
    expect(weekdayOf("2028-02-29")).toBe(2);
  });

  it("counts whole days, signed", () => {
    expect(daysBetween("2026-09-28", "2026-09-30")).toBe(2);
    expect(daysBetween("2026-09-30", "2026-09-28")).toBe(-2);
    expect(daysBetween("2025-12-31", "2026-01-01")).toBe(1);
  });

  it("knows February in leap and common years", () => {
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2100, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(dayExists(2026, 4, 31)).toBe(false);
    expect(dayExists(2026, 13, 1)).toBe(false);
    expect(dayExists(2026, 12, 31)).toBe(true);
  });
});

describe("defaultDirection", () => {
  const today = "2026-09-29";
  it("a field ending today or earlier looks back (a Beleg)", () => {
    expect(defaultDirection(undefined, today, today)).toBe("past");
    expect(defaultDirection("2020-01-01", "2026-01-01", today)).toBe("past");
  });

  it("a field starting today or later looks forward (a Frist)", () => {
    expect(defaultDirection(today, undefined, today)).toBe("future");
    expect(defaultDirection("2026-10-01", undefined, today)).toBe("future");
  });

  it("anything else leans to the nearest reading", () => {
    expect(defaultDirection(undefined, undefined, today)).toBe("nearest");
    expect(defaultDirection("2026-01-01", "2026-12-31", today)).toBe("nearest");
  });
});

describe("inferDayMonth — the year a person leaves out", () => {
  it("past: the latest such day on or before today", () => {
    expect(inferDayMonth(15, 3, "2026-09-29", "past")).toBe("2026-03-15");
    expect(inferDayMonth(15, 10, "2026-09-29", "past")).toBe("2025-10-15");
    expect(inferDayMonth(29, 9, "2026-09-29", "past")).toBe("2026-09-29"); // today counts
  });

  it("future: the earliest such day on or after today", () => {
    expect(inferDayMonth(15, 3, "2026-09-29", "future")).toBe("2027-03-15");
    expect(inferDayMonth(15, 10, "2026-09-29", "future")).toBe("2026-10-15");
    expect(inferDayMonth(29, 9, "2026-09-29", "future")).toBe("2026-09-29"); // today counts
  });

  it("nearest: whichever is closer", () => {
    // 15.03.2026 is 198 days back, 15.03.2027 167 ahead.
    expect(inferDayMonth(15, 3, "2026-09-29", "nearest")).toBe("2027-03-15");
    expect(inferDayMonth(15, 8, "2026-09-29", "nearest")).toBe("2026-08-15");
  });

  it("on 1 January: 31.12. is yesterday looking back and a year away looking forward", () => {
    expect(inferDayMonth(31, 12, "2026-01-01", "past")).toBe("2025-12-31");
    expect(inferDayMonth(31, 12, "2026-01-01", "future")).toBe("2026-12-31");
    expect(inferDayMonth(31, 12, "2026-01-01", "nearest")).toBe("2025-12-31");
    expect(inferDayMonth(1, 1, "2026-01-01", "past")).toBe("2026-01-01");
  });

  it("on 31 December: 1.1. is tomorrow looking forward and a year ago looking back", () => {
    expect(inferDayMonth(1, 1, "2026-12-31", "future")).toBe("2027-01-01");
    expect(inferDayMonth(1, 1, "2026-12-31", "past")).toBe("2026-01-01");
    expect(inferDayMonth(1, 1, "2026-12-31", "nearest")).toBe("2027-01-01");
  });

  it("never walks more than a year for 29.02.: no leap year in reach is no answer", () => {
    expect(inferDayMonth(29, 2, "2026-09-29", "past")).toBeNull(); // not 2024
    expect(inferDayMonth(29, 2, "2026-09-29", "future")).toBeNull(); // not 2028
    expect(inferDayMonth(29, 2, "2028-02-29", "past")).toBe("2028-02-29");
    expect(inferDayMonth(29, 2, "2027-10-06", "future")).toBe("2028-02-29");
    expect(inferDayMonth(29, 2, "2025-01-10", "past")).toBe("2024-02-29");
  });

  it("inferYear names the year a day-month would be read in, existing or not", () => {
    expect(inferYear(29, 2, "2026-10-06", "past")).toBe(2026);
    expect(inferYear(29, 2, "2026-10-06", "future")).toBe(2027);
    expect(inferYear(29, 2, "2026-01-10", "past")).toBe(2025);
    expect(inferYear(29, 2, "2026-10-06", "nearest")).toBe(2027);
  });

  it("returns null for a day no year has", () => {
    expect(inferDayMonth(31, 2, "2026-09-29", "past")).toBeNull();
    expect(inferDayMonth(31, 4, "2026-09-29", "past")).toBeNull();
    expect(inferDayMonth(0, 4, "2026-09-29", "past")).toBeNull();
    expect(inferDayMonth(15, 13, "2026-09-29", "past")).toBeNull();
  });
});

describe("inferDay — a bare day (`15.`)", () => {
  it("is this month's when that is on the right side of today", () => {
    expect(inferDay(15, "2026-09-29", "past")).toBe("2026-09-15");
    expect(inferDay(29, "2026-09-29", "past")).toBe("2026-09-29");
    expect(inferDay(30, "2026-09-29", "future")).toBe("2026-09-30");
  });

  it("moves to the neighbouring month in the direction otherwise", () => {
    expect(inferDay(30, "2026-09-29", "past")).toBe("2026-08-30");
    expect(inferDay(15, "2026-09-29", "future")).toBe("2026-10-15");
  });

  it("skips a month that does not have the day", () => {
    expect(inferDay(31, "2026-09-29", "past")).toBe("2026-08-31");
    expect(inferDay(31, "2026-09-29", "future")).toBe("2026-10-31");
  });

  it("never walks more than one month: a day only two months away is no answer", () => {
    expect(inferDay(31, "2026-03-15", "past")).toBeNull(); // February has none, January is two back
    expect(inferDay(30, "2026-03-01", "past")).toBeNull();
    expect(inferDay(31, "2026-10-06", "past")).toBeNull(); // not 31 August
    expect(inferDay(31, "2026-10-06", "future")).toBe("2026-10-31");
  });

  it("nearest picks the closer month", () => {
    expect(inferDay(2, "2026-09-29", "nearest")).toBe("2026-10-02");
    expect(inferDay(20, "2026-09-29", "nearest")).toBe("2026-09-20");
  });

  it("returns null for a day no month has", () => {
    expect(inferDay(0, "2026-09-29", "past")).toBeNull();
    expect(inferDay(32, "2026-09-29", "past")).toBeNull();
  });
});

describe("resolveWeekday", () => {
  const wednesday = "2026-09-30";
  it("past: the most recent, today counting", () => {
    expect(resolveWeekday(3, wednesday, "past")).toBe(wednesday);
    expect(resolveWeekday(1, wednesday, "past")).toBe("2026-09-28");
    expect(resolveWeekday(4, wednesday, "past")).toBe("2026-09-24");
  });

  it("future: the next, today counting", () => {
    expect(resolveWeekday(3, wednesday, "future")).toBe(wednesday);
    expect(resolveWeekday(1, wednesday, "future")).toBe("2026-10-05");
  });

  it("nearest: the closer of the two", () => {
    expect(resolveWeekday(1, wednesday, "nearest")).toBe("2026-09-28");
    expect(resolveWeekday(5, wednesday, "nearest")).toBe("2026-10-02");
  });

  it("strict excludes today", () => {
    expect(resolveWeekday(3, wednesday, "past", true)).toBe("2026-09-23");
    expect(resolveWeekday(3, wednesday, "future", true)).toBe("2026-10-07");
  });
});

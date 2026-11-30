// The date engine's zone helpers: which calendar day and year an instant is,
// counted in a zone the caller names.
import { describe, expect, it } from "vitest";
import {
  runtimeTimeZone,
  todayIn,
  yearIn,
  ymdIn,
  ymdPlusDaysIn,
} from "@aurora/svelte/date";

describe("ymdIn / todayIn", () => {
  it("counts the day in the named zone, not in UTC or the runtime's", () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Berlin, still 31 Dec in New York.
    const at = new Date("2025-12-31T23:30:00Z");
    expect(ymdIn(at, "Europe/Berlin")).toBe("2026-01-01");
    expect(ymdIn(at, "America/New_York")).toBe("2025-12-31");
    expect(ymdIn(at, "UTC")).toBe("2025-12-31");
    expect(ymdIn(at, "Asia/Bangkok")).toBe("2026-01-01");
  });

  it("todayIn reads an injected clock", () => {
    const now = new Date("2026-03-29T00:30:00Z");
    expect(todayIn("Europe/Berlin", now)).toBe("2026-03-29");
    expect(todayIn("Pacific/Honolulu", now)).toBe("2026-03-28");
  });

  it("todayIn without a clock is today in that zone", () => {
    expect(todayIn("Europe/Berlin")).toBe(ymdIn(new Date(), "Europe/Berlin"));
  });

  it("runtimeTimeZone names a zone Intl accepts", () => {
    expect(() => ymdIn(new Date(), runtimeTimeZone())).not.toThrow();
  });
});

describe("yearIn", () => {
  it("is the calendar year of the instant in the zone, around New Year", () => {
    expect(yearIn(new Date("2025-12-31T22:59:59Z"), "Europe/Berlin")).toBe(
      2025,
    );
    expect(yearIn(new Date("2025-12-31T23:00:00Z"), "Europe/Berlin")).toBe(
      2026,
    );
    expect(yearIn(new Date("2026-01-01T04:59:59Z"), "America/New_York")).toBe(
      2025,
    );
  });

  it("refuses an invalid date instead of returning NaN", () => {
    expect(() => yearIn(new Date("not a date"), "Europe/Berlin")).toThrow();
  });
});

describe("ymdPlusDaysIn", () => {
  it("steps calendar days from the zone's day, across both DST switches", () => {
    // 00:30 Berlin on the spring-forward Sunday (22:30 UTC the day before).
    const spring = new Date("2026-03-28T23:30:00Z");
    expect(ymdPlusDaysIn(0, "Europe/Berlin", spring)).toBe("2026-03-29");
    expect(ymdPlusDaysIn(1, "Europe/Berlin", spring)).toBe("2026-03-30");
    expect(ymdPlusDaysIn(-1, "Europe/Berlin", spring)).toBe("2026-03-28");
    const autumn = new Date("2026-10-24T22:30:00Z");
    expect(ymdPlusDaysIn(1, "Europe/Berlin", autumn)).toBe("2026-10-26");
    expect(ymdPlusDaysIn(-366, "Europe/Berlin", autumn)).toBe("2025-10-24");
  });

  it("lands on the same day in another zone only when that zone agrees", () => {
    const at = new Date("2025-12-31T23:30:00Z");
    expect(ymdPlusDaysIn(1, "Europe/Berlin", at)).toBe("2026-01-02");
    expect(ymdPlusDaysIn(1, "UTC", at)).toBe("2026-01-01");
  });
});

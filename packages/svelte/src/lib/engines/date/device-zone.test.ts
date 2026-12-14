// @vitest-environment node
/**
 * The device's own zone never leaks into the date engine: the same answers
 * on a runner in UTC, a laptop in Los Angeles and a phone at UTC+14. Node
 * applies a change of `process.env.TZ` at run time to `Date`, so each block
 * first proves the change took (a runtime that ignored it would make the
 * rest prove nothing).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { groupByDay } from "./events";
import {
  formatInstant,
  formatTimeRange,
  fromInstant,
  nowInstant,
  resolveWall,
  toInstant,
  transitionsBetween,
} from "./instant";
import { formatPlainTime, parseTimeText } from "./time";
import { periodContaining, rangePresets } from "./ranges";
import { weekNumber } from "./week";

const plain = (s: string) => s.replace(/[\u00a0\u2009\u202f]/g, " ");

/** `getTimezoneOffset()` of 1 January 2026 in each device zone (minutes WEST of UTC). */
const JANUARY_OFFSET: Record<string, number> = {
  UTC: 0,
  "America/Los_Angeles": 480,
  "Pacific/Kiritimati": -840,
};

describe.each(Object.keys(JANUARY_OFFSET))("on a device in %s", (zone) => {
  const saved = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = zone;
  });
  afterAll(() => {
    if (saved === undefined) delete process.env.TZ;
    else process.env.TZ = saved;
  });

  it("the runtime took the zone", () => {
    expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(JANUARY_OFFSET[zone]);
  });

  it("instants resolve in the zone they name", () => {
    expect(toInstant("2026-03-29", "02:30", "Europe/Berlin")).toBe(
      "2026-03-29T03:30+02:00",
    );
    expect(resolveWall("2026-10-25", "02:30", "Europe/Berlin").kind).toBe(
      "overlap",
    );
    expect(fromInstant("2026-11-03T23:30Z", "Europe/Berlin")).toEqual({
      date: "2026-11-04",
      time: "00:30",
      offset: 60,
    });
    expect(
      nowInstant(new Date(Date.UTC(2026, 10, 16, 13, 42)), "Europe/Berlin"),
    ).toBe("2026-11-16T14:42+01:00");
    expect(
      transitionsBetween(
        "2026-01-01T00:00Z",
        "2027-01-01T00:00Z",
        "Europe/Berlin",
      ),
    ).toHaveLength(2);
  });

  it("formatting uses the zone it is given", () => {
    const o = {
      locale: "en-US",
      timeZone: "Europe/Berlin",
      hourCycle: 24 as const,
    };
    expect(plain(formatInstant("2026-11-03T13:05Z", o))).toBe(
      "Nov 3, 2026, 14:05",
    );
    expect(plain(formatInstant("2026-11-03", o))).toBe("Nov 3, 2026");
    expect(
      plain(
        formatTimeRange("2026-11-03T21:00Z", "2026-11-04T05:00Z", {
          ...o,
          locale: "en-GB",
        }),
      ),
    ).toBe("22:00–06:00 +1");
  });

  it("wall times read and write alike", () => {
    const words = { noon: [], midnight: [], am: [], pm: [], hourSuffix: [] };
    expect(
      parseTimeText("930", { locale: "en-US", hourCycle: 12, words }),
    ).toBe("09:30");
    expect(
      plain(formatPlainTime("21:30", { locale: "en-US", hourCycle: 12 })),
    ).toBe("9:30 PM");
  });

  it("days group in the view's zone", () => {
    const g = groupByDay(
      [{ s: "2026-11-03T23:30Z" }, { s: "2026-11-03" }],
      { getStart: (i: { s: string }) => i.s },
      { timeZone: "Europe/Berlin" },
    );
    expect(g.map((d) => d.day)).toEqual(["2026-11-03", "2026-11-04"]);
  });

  it("weeks and ranges are calendar arithmetic", () => {
    expect(
      weekNumber("2021-01-03", {
        firstDay: 1,
        minimalDays: 4,
        weekend: [6, 7],
      }),
    ).toEqual({
      week: 53,
      weekYear: 2020,
    });
    expect(periodContaining("2026-02-28", 31)).toEqual({
      start: "2026-02-28",
      end: "2026-03-30",
    });
    expect(
      rangePresets
        .thisWeek()
        .range("2026-11-01", { firstDay: 1, minimalDays: 4, weekend: [6, 7] }),
    ).toEqual({ start: "2026-10-26", end: "2026-11-01" });
  });
});

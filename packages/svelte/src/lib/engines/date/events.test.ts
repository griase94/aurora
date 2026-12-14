// @vitest-environment node
import { describe, expect, it } from "vitest";
import { groupByDay } from "./events";

interface Item {
  key: string;
  start: string;
  end?: string | null;
}

const acc = {
  getStart: (i: Item) => i.start,
  getEnd: (i: Item) => (i.end === undefined ? null : i.end),
};

const shape = (groups: ReturnType<typeof groupByDay<Item>>) =>
  groups.map((g) => ({
    day: g.day,
    items: g.items.map((e) =>
      [
        e.item.key,
        e.running && "running",
        e.nextDay && "nextDay",
        e.continued && "continued",
        e.dayOf && `${e.dayOf.n}/${e.dayOf.total}`,
      ]
        .filter(Boolean)
        .join(" "),
    ),
  }));

describe("groupByDay", () => {
  const BERLIN = { timeZone: "Europe/Berlin" };

  it("lists an overnight item once, under its start day, with nextDay", () => {
    const items: Item[] = [
      { key: "night", start: "2026-11-03T21:00Z", end: "2026-11-04T05:00Z" },
      { key: "late", start: "2026-11-03T15:00Z", end: "2026-11-03T23:00Z" },
      {
        key: "to-midnight",
        start: "2026-11-04T19:00Z",
        end: "2026-11-04T23:00Z",
      },
    ];
    expect(shape(groupByDay(items, acc, BERLIN))).toEqual([
      { day: "2026-11-03", items: ["late", "night nextDay"] },
      { day: "2026-11-04", items: ["to-midnight"] },
    ]);
  });

  it("repeats an all-day item on each of its days, and clips to the window", () => {
    const items: Item[] = [
      { key: "trip", start: "2026-11-02", end: "2026-11-06" },
      { key: "one", start: "2026-11-03", end: "2026-11-03" },
      { key: "meeting", start: "2026-11-03T09:00Z", end: "2026-11-03T10:00Z" },
    ];
    expect(shape(groupByDay(items, acc, BERLIN))).toEqual([
      { day: "2026-11-02", items: ["trip 1/5"] },
      { day: "2026-11-03", items: ["trip continued 2/5", "one", "meeting"] },
      { day: "2026-11-04", items: ["trip continued 3/5"] },
      { day: "2026-11-05", items: ["trip continued 4/5"] },
      { day: "2026-11-06", items: ["trip continued 5/5"] },
    ]);
    expect(
      shape(
        groupByDay(items, acc, {
          ...BERLIN,
          from: "2026-11-04",
          to: "2026-11-05",
        }),
      ),
    ).toEqual([
      { day: "2026-11-04", items: ["trip continued 3/5"] },
      { day: "2026-11-05", items: ["trip continued 4/5"] },
    ]);
  });

  it("marks an item with no end yet as running; an item with no end accessor is a point", () => {
    const items: Item[] = [
      { key: "shift", start: "2026-11-03T07:00Z", end: null },
    ];
    expect(shape(groupByDay(items, acc, BERLIN))).toEqual([
      { day: "2026-11-03", items: ["shift running"] },
    ]);
    expect(
      shape(groupByDay(items, { getStart: acc.getStart }, BERLIN)),
    ).toEqual([{ day: "2026-11-03", items: ["shift"] }]);
  });

  it("orders a day: all-day, then start, then the longer first, then as given", () => {
    const items: Item[] = [
      { key: "b-short", start: "2026-11-03T08:00Z", end: "2026-11-03T09:00Z" },
      { key: "c-later", start: "2026-11-03T10:00Z", end: "2026-11-03T11:00Z" },
      { key: "a-long", start: "2026-11-03T08:00Z", end: "2026-11-03T12:00Z" },
      { key: "b-twin", start: "2026-11-03T08:00Z", end: "2026-11-03T09:00Z" },
      { key: "all-day", start: "2026-11-03" },
    ];
    expect(shape(groupByDay(items, acc, BERLIN))[0]!.items).toEqual([
      "all-day",
      "a-long",
      "b-short",
      "b-twin",
      "c-later",
    ]);
  });

  it("uses the view's zone for the day, not the runtime's", () => {
    const items: Item[] = [
      { key: "x", start: "2026-11-03T23:30Z", end: "2026-11-04T00:30Z" },
    ];
    expect(groupByDay(items, acc, { timeZone: "UTC" })[0]!.day).toBe(
      "2026-11-03",
    );
    expect(groupByDay(items, acc, { timeZone: "Europe/Berlin" })[0]!.day).toBe(
      "2026-11-04",
    );
    expect(
      groupByDay(items, acc, { timeZone: "America/Los_Angeles" })[0]!.day,
    ).toBe("2026-11-03");
  });

  it("groups across a DST night by the zone's wall days", () => {
    const items: Item[] = [
      { key: "night", start: "2026-10-24T20:00Z", end: "2026-10-25T05:00Z" },
      { key: "morning", start: "2026-10-25T07:00Z", end: "2026-10-25T08:00Z" },
    ];
    expect(shape(groupByDay(items, acc, BERLIN))).toEqual([
      { day: "2026-10-24", items: ["night nextDay"] },
      { day: "2026-10-25", items: ["morning"] },
    ]);
  });

  it("never lands a timed item on the day Pacific/Apia skipped, and keeps calendar days for all-day items", () => {
    const items: Item[] = [
      { key: "before", start: "2011-12-30T09:00Z", end: "2011-12-30T09:30Z" },
      { key: "after", start: "2011-12-30T10:00Z", end: "2011-12-30T11:00Z" },
      { key: "holiday", start: "2011-12-29", end: "2011-12-31" },
    ];
    expect(shape(groupByDay(items, acc, { timeZone: "Pacific/Apia" }))).toEqual(
      [
        { day: "2011-12-29", items: ["holiday 1/3", "before"] },
        { day: "2011-12-30", items: ["holiday continued 2/3"] },
        { day: "2011-12-31", items: ["holiday continued 3/3", "after"] },
      ],
    );
  });
});

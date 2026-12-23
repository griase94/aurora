import { describe, expect, it } from "vitest";
import { quickPickIso, resolveQuicks, type DateQuickName } from "./quick-picks.js";

const label = (k: DateQuickName) => ({ today: "Today", yesterday: "Yesterday", tomorrow: "Tomorrow" })[k];
const at = (
  over: { today?: string; min?: string; max?: string; years?: [number, number] } = {},
) => ({
  today: "2026-03-01",
  label,
  ...over,
});

describe("quickPickIso", () => {
  it("counts named days on the calendar, across a month end", () => {
    expect(quickPickIso("today", "2026-03-01")).toBe("2026-03-01");
    expect(quickPickIso("yesterday", "2026-03-01")).toBe("2026-02-28");
    expect(quickPickIso("tomorrow", "2026-02-28")).toBe("2026-03-01");
  });

  it("keeps the first names of two picks", () => {
    expect(quickPickIso("heute", "2026-03-01")).toBe("2026-03-01");
    expect(quickPickIso("gestern", "2026-03-01")).toBe("2026-02-28");
  });
});

describe("resolveQuicks", () => {
  it("names the days from the pack, in the caller's order", () => {
    expect(resolveQuicks(["yesterday", "heute"], at())).toEqual([
      { key: "yesterday", label: "Yesterday", iso: "2026-02-28" },
      { key: "today", label: "Today", iso: "2026-03-01" },
    ]);
  });

  it("takes picks of the app's own: a fixed day, or one counted from today", () => {
    const picks = resolveQuicks(
      [
        { label: "Year start", date: "2026-01-01" },
        { key: "same", label: "Same day", date: (today) => today },
      ],
      at(),
    );
    expect(picks).toEqual([
      { key: "1", label: "Year start", iso: "2026-01-01" },
      { key: "same", label: "Same day", iso: "2026-03-01" },
    ]);
  });

  it("leaves out a pick the bounds would refuse; the bounds themselves count", () => {
    const keys = (over: { min?: string; max?: string }) =>
      resolveQuicks(["yesterday", "today", "tomorrow"], at(over)).map((p) => p.key);
    expect(keys({ max: "2026-03-01" })).toEqual(["yesterday", "today"]);
    expect(keys({ min: "2026-03-01" })).toEqual(["today", "tomorrow"]);
    expect(keys({ min: "2026-03-02", max: "2026-03-01" })).toEqual([]);
  });

  it("leaves out a day outside the years, and one that is no day", () => {
    const own = (date: string) => ({ label: date, date });
    const isos = resolveQuicks(
      [own("2025-12-31"), own("2026-01-01"), own(""), own("tomorrow"), own("2026-02-31")],
      at({ years: [2026, 2026] }),
    ).map((p) => p.iso);
    expect(isos).toEqual(["2026-01-01"]);
  });

  it("stands a day named twice once", () => {
    expect(resolveQuicks(["today", "heute"], at())).toHaveLength(1);
  });

  it("keeps two picks of the app that ask for one key", () => {
    const keys = resolveQuicks(
      [
        { key: "2", label: "A", date: "2026-01-01" },
        { label: "B", date: "2026-01-02" },
      ],
      at(),
    ).map((p) => p.key);
    expect(new Set(keys).size).toBe(2);
  });

  it("is empty without a list", () => {
    expect(resolveQuicks(undefined, at())).toEqual([]);
  });
});

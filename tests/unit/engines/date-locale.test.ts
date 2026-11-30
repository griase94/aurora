// What a locale says about the calendar: its first weekday and its month
// names, from Intl.
import { afterEach, describe, expect, it, vi } from "vitest";
import { monthNames, weekStartOf } from "@aurora/svelte/date";

describe("weekStartOf", () => {
  it("is the locale's own first day, ISO numbered", () => {
    expect(weekStartOf("de-DE")).toBe(1);
    expect(weekStartOf("en-GB")).toBe(1);
    expect(weekStartOf("en-US")).toBe(7);
    expect(weekStartOf("pt-BR")).toBe(7);
    expect(weekStartOf("ar-EG")).toBe(6);
  });

  it("starts an unknown or invalid locale on Monday, the ISO week", () => {
    expect(weekStartOf("not a locale")).toBe(1);
    expect(weekStartOf("xx")).toBe(1);
  });
});

describe("weekStartOf without Intl.Locale#getWeekInfo (Firefox before 145)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // The fallback table must give what Node's Intl gives, for every region
  // Intl knows: otherwise a browser without weekInfo would start the week on
  // a different day than every other browser.
  it("the CLDR fallback table agrees with Intl for every region", async () => {
    const proto = Intl.Locale.prototype as unknown as Record<string, unknown>;
    const regions: string[] = [];
    for (let a = 65; a <= 90; a++)
      for (let b = 65; b <= 90; b++)
        regions.push(String.fromCharCode(a) + String.fromCharCode(b));
    const expected = new Map<string, number>();
    for (const r of regions) {
      const l = new Intl.Locale(`und-${r}`) as Intl.Locale & {
        getWeekInfo?: () => { firstDay: number };
      };
      // Deprecated codes (BU, YD …) canonicalise to another region.
      if (l.maximize().region !== r) continue;
      const first = l.getWeekInfo?.().firstDay;
      if (first !== undefined) expected.set(r, first);
    }
    expect(expected.size).toBeGreaterThan(200);

    // Both spellings V8 has shipped: the method, and the older getter.
    vi.spyOn(
      proto as { getWeekInfo: () => unknown },
      "getWeekInfo",
    ).mockReturnValue(undefined);
    if (Object.getOwnPropertyDescriptor(Intl.Locale.prototype, "weekInfo"))
      vi.spyOn(
        proto as { readonly weekInfo: unknown },
        "weekInfo",
        "get",
      ).mockReturnValue(undefined);
    // The spies hold: without them this test would compare Intl with itself.
    expect(
      (
        new Intl.Locale("en-US") as Intl.Locale & {
          getWeekInfo?: () => unknown;
        }
      ).getWeekInfo?.(),
    ).toBeUndefined();
    vi.resetModules();
    const fresh =
      await import("../../../packages/svelte/src/lib/engines/date/locale.js");
    const mismatches: string[] = [];
    for (const [r, first] of expected) {
      const got = fresh.weekStartOf(`und-${r}`);
      if (got !== first) mismatches.push(`${r}: table ${got}, Intl ${first}`);
    }
    expect(mismatches).toEqual([]);
  });
});

describe("monthNames", () => {
  it("gives de-DE's standalone month names, exactly the words the kit used to list", () => {
    expect(monthNames("de-DE")).toEqual([
      "Januar",
      "Februar",
      "März",
      "April",
      "Mai",
      "Juni",
      "Juli",
      "August",
      "September",
      "Oktober",
      "November",
      "Dezember",
    ]);
    expect(monthNames("de-DE", "short")).toEqual([
      "Jan",
      "Feb",
      "Mär",
      "Apr",
      "Mai",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Okt",
      "Nov",
      "Dez",
    ]);
  });

  it("follows the locale", () => {
    expect(monthNames("en-US").slice(0, 3)).toEqual([
      "January",
      "February",
      "March",
    ]);
    expect(monthNames("en-US", "short")[2]).toBe("Mar");
  });

  it("returns one frozen list per locale and width", () => {
    const a = monthNames("de-DE");
    expect(monthNames("de-DE")).toBe(a);
    expect(Object.isFrozen(a)).toBe(true);
  });
});

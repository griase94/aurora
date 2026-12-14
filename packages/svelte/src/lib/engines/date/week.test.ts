// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { weekRulesOf, weekStartOf, type WeekRules } from "./locale";
import { isoWeekdayOf, monthWeeks, startOfWeek, weekNumber } from "./week";

const ISO: WeekRules = { firstDay: 1, minimalDays: 4, weekend: [6, 7] };
const US: WeekRules = { firstDay: 7, minimalDays: 1, weekend: [6, 7] };

type WithWeekInfo = Intl.Locale & {
  getWeekInfo?: () => { firstDay: number; weekend: number[] };
};

describe("weekRulesOf", () => {
  it("knows Europe, the US and Egypt", () => {
    expect(weekRulesOf("de-DE")).toEqual(ISO);
    expect(weekRulesOf("en-US")).toEqual(US);
    expect(weekRulesOf("ar-EG")).toEqual({
      firstDay: 6,
      minimalDays: 1,
      weekend: [5, 6],
    });
    expect(weekRulesOf("not a locale")).toEqual(ISO);
  });

  const LOCALES = [
    "de-DE",
    "de-AT",
    "de-CH",
    "en-US",
    "en-GB",
    "en-IE",
    "en-CA",
    "en-AU",
    "en-IN",
    "fr-FR",
    "fr-CA",
    "es-ES",
    "es-MX",
    "pt-BR",
    "pt-PT",
    "it-IT",
    "nl-NL",
    "sv-SE",
    "nb-NO",
    "da-DK",
    "fi-FI",
    "pl-PL",
    "cs-CZ",
    "hu-HU",
    "ru-RU",
    "tr-TR",
    "ar-EG",
    "ar-SA",
    "he-IL",
    "fa-IR",
    "ja-JP",
    "ko-KR",
    "zh-CN",
    "zh-TW",
    "hi-IN",
    "th-TH",
    "id-ID",
    "ps-AF",
    "sw-UG",
    "dv-MV",
  ];
  it(`agrees with Node's Intl on first day and weekend for ${LOCALES.length} locales`, () => {
    for (const l of LOCALES) {
      const info = (new Intl.Locale(l) as WithWeekInfo).getWeekInfo?.();
      if (!info) continue;
      const r = weekRulesOf(l);
      expect(r.firstDay, l).toBe(info.firstDay);
      expect(r.weekend, l).toEqual(info.weekend);
    }
    expect(weekStartOf("ar-EG")).toBe(6);
  });

  it("counts ISO weeks where CLDR says four minimal days", () => {
    for (const l of ["de-DE", "en-GB", "fr-FR", "sv-SE", "ru-RU"])
      expect(weekRulesOf(l).minimalDays, l).toBe(4);
    for (const l of ["en-US", "ja-JP", "pt-BR", "ar-EG"])
      expect(weekRulesOf(l).minimalDays, l).toBe(1);
  });
});

describe("weekRulesOf without Intl's week info", () => {
  afterEach(() => vi.restoreAllMocks());

  it("the CLDR fallback tables give Intl's first day and weekend for every region", () => {
    const regions: string[] = [];
    for (let a = 65; a <= 90; a++)
      for (let b = 65; b <= 90; b++) regions.push(String.fromCharCode(a, b));
    const expected = new Map<string, { firstDay: number; weekend: number[] }>();
    for (const r of regions) {
      const l = new Intl.Locale(`und-${r}`) as WithWeekInfo;
      if (l.maximize().region !== r) continue;
      const info = l.getWeekInfo?.();
      if (info)
        expected.set(r, {
          firstDay: info.firstDay,
          weekend: [...info.weekend],
        });
    }
    expect(expected.size).toBeGreaterThan(200);

    const proto = Intl.Locale.prototype as unknown as Record<string, unknown>;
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
    expect(
      (new Intl.Locale("en-US") as WithWeekInfo).getWeekInfo?.(),
    ).toBeUndefined();

    const wrong: string[] = [];
    for (const [r, info] of expected) {
      // A private-use subtag: a tag the cache has not seen yet.
      const rules = weekRulesOf(`und-${r}-x-fallback`);
      if (
        rules.firstDay !== info.firstDay ||
        rules.weekend.join() !== info.weekend.join()
      )
        wrong.push(
          `${r}: ${rules.firstDay}/${rules.weekend} vs ${info.firstDay}/${info.weekend}`,
        );
    }
    expect(wrong).toEqual([]);
  });
});

describe("week arithmetic", () => {
  it("starts a week on the given day", () => {
    expect(isoWeekdayOf("2026-11-01")).toBe(7);
    expect(startOfWeek("2026-11-04", 1)).toBe("2026-11-02");
    expect(startOfWeek("2026-11-04", 7)).toBe("2026-11-01");
    expect(startOfWeek("2026-11-07", 6)).toBe("2026-11-07");
    expect(startOfWeek("2026-11-02", 1)).toBe("2026-11-02");
  });

  it("numbers ISO weeks at the edge years", () => {
    expect(weekNumber("2020-12-31", ISO)).toEqual({ week: 53, weekYear: 2020 });
    expect(weekNumber("2021-01-03", ISO)).toEqual({ week: 53, weekYear: 2020 });
    expect(weekNumber("2021-01-04", ISO)).toEqual({ week: 1, weekYear: 2021 });
    expect(weekNumber("2024-12-30", ISO)).toEqual({ week: 1, weekYear: 2025 });
    expect(weekNumber("2026-01-01", ISO)).toEqual({ week: 1, weekYear: 2026 });
    expect(weekNumber("2026-12-31", ISO)).toEqual({ week: 53, weekYear: 2026 });
    expect(weekNumber("2027-01-03", ISO)).toEqual({ week: 53, weekYear: 2026 });
    expect(weekNumber("2015-12-31", ISO)).toEqual({ week: 53, weekYear: 2015 });
  });

  it("agrees with an independent ISO week formula for every day of 2000–2040", () => {
    const iso = (y: number, m: number, d: number) => {
      const t = new Date(Date.UTC(y, m - 1, d));
      const wd = t.getUTCDay() || 7;
      t.setUTCDate(t.getUTCDate() + 4 - wd);
      const y0 = t.getUTCFullYear();
      return {
        week: Math.ceil(
          ((t.getTime() - Date.UTC(y0, 0, 1)) / 86_400_000 + 1) / 7,
        ),
        weekYear: y0,
      };
    };
    for (
      let t = Date.UTC(2000, 0, 1);
      t <= Date.UTC(2040, 11, 31);
      t += 86_400_000
    ) {
      const d = new Date(t);
      const s = d.toISOString().slice(0, 10);
      const want = iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
      const got = weekNumber(s, ISO);
      if (got.week !== want.week || got.weekYear !== want.weekYear)
        expect(got, s).toEqual(want);
    }
  });

  it("numbers US weeks: the week that holds 1 January is week 1", () => {
    expect(weekNumber("2026-01-01", US)).toEqual({ week: 1, weekYear: 2026 });
    expect(weekNumber("2025-12-28", US)).toEqual({ week: 1, weekYear: 2026 });
    expect(weekNumber("2025-12-27", US)).toEqual({ week: 52, weekYear: 2025 });
    expect(weekNumber("2022-01-01", US)).toEqual({ week: 1, weekYear: 2022 });
    expect(weekNumber("2022-01-02", US)).toEqual({ week: 2, weekYear: 2022 });
    expect(weekNumber("2022-12-31", US)).toEqual({ week: 53, weekYear: 2022 });
  });

  it("lays out a month in rows, six when fixed", () => {
    const feb = monthWeeks(2026, 2, 1);
    expect(feb).toHaveLength(5);
    expect(feb[0]![0]).toBe("2026-01-26");
    expect(feb[4]![6]).toBe("2026-03-01");
    const febUs = monthWeeks(2026, 2, 7);
    expect(febUs[0]![0]).toBe("2026-02-01");
    expect(febUs).toHaveLength(4);
    const fixed = monthWeeks(2026, 2, 1, true);
    expect(fixed).toHaveLength(6);
    expect(fixed[5]![6]).toBe("2026-03-08");
    const aug = monthWeeks(2026, 8, 1);
    expect(aug).toHaveLength(6);
    expect(aug[0]![0]).toBe("2026-07-27");
    expect(aug[5]![0]).toBe("2026-08-31");
    expect(monthWeeks(2026, 12, 1).at(-1)!.at(-1)).toBe("2027-01-03");
  });
});

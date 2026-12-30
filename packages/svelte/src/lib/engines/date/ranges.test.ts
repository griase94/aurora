// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { WeekRules } from "./locale";
import {
  decodeInterval,
  encodeInterval,
  formatDateRange,
  periodContaining,
  rangeDays,
  rangePresets,
  readDateRangeForm,
  type RangePreset,
} from "./ranges";

const plain = (s: string) => s.replace(/[\u00a0\u2009\u202f]/g, " ");

const ISO: WeekRules = { firstDay: 1, minimalDays: 4, weekend: [6, 7] };
const US: WeekRules = { firstDay: 7, minimalDays: 1, weekend: [6, 7] };

const at = (p: RangePreset, today: string, rules: WeekRules = ISO) => {
  const r = p.range(today, rules);
  return `${r.start}/${r.end}`;
};

describe("rangePresets on fixed todays", () => {
  it("days and weeks", () => {
    expect(at(rangePresets.today(), "2028-02-29")).toBe(
      "2028-02-29/2028-02-29",
    );
    expect(at(rangePresets.yesterday(), "2028-03-01")).toBe(
      "2028-02-29/2028-02-29",
    );
    // 2028-02-29 is a Tuesday.
    expect(at(rangePresets.thisWeek(), "2028-02-29")).toBe(
      "2028-02-28/2028-03-05",
    );
    expect(at(rangePresets.thisWeek(), "2028-02-29", US)).toBe(
      "2028-02-27/2028-03-04",
    );
    expect(at(rangePresets.lastWeek(), "2028-02-29")).toBe(
      "2028-02-21/2028-02-27",
    );
    expect(at(rangePresets.lastDays(30), "2028-02-29")).toBe(
      "2028-01-31/2028-02-29",
    );
    expect(at(rangePresets.lastDays(1), "2028-02-29")).toBe(
      "2028-02-29/2028-02-29",
    );
    expect(rangePresets.lastDays(7).id).toBe("last-7-days");
    expect(() => rangePresets.lastDays(0)).toThrow(RangeError);
  });

  it("months", () => {
    expect(at(rangePresets.thisMonth(), "2028-02-29")).toBe(
      "2028-02-01/2028-02-29",
    );
    expect(at(rangePresets.lastMonth(), "2028-03-31")).toBe(
      "2028-02-01/2028-02-29",
    );
    expect(at(rangePresets.lastMonth(), "2026-01-15")).toBe(
      "2025-12-01/2025-12-31",
    );
  });

  it("calendar quarters at their edges", () => {
    expect(at(rangePresets.thisQuarter(), "2026-03-31")).toBe(
      "2026-01-01/2026-03-31",
    );
    expect(at(rangePresets.thisQuarter(), "2026-04-01")).toBe(
      "2026-04-01/2026-06-30",
    );
    expect(at(rangePresets.thisQuarter(), "2026-12-31")).toBe(
      "2026-10-01/2026-12-31",
    );
    expect(at(rangePresets.lastQuarter(), "2026-01-01")).toBe(
      "2025-10-01/2025-12-31",
    );
    expect(at(rangePresets.lastQuarter(), "2026-07-01")).toBe(
      "2026-04-01/2026-06-30",
    );
  });

  it("years", () => {
    expect(at(rangePresets.thisYear(), "2028-02-29")).toBe(
      "2028-01-01/2028-12-31",
    );
    expect(at(rangePresets.lastYear(), "2028-02-29")).toBe(
      "2027-01-01/2027-12-31",
    );
  });

  it("fiscal years starting in April, at 31 March and 1 April", () => {
    const fy = { fiscalYearStart: 4 };
    expect(at(rangePresets.thisYear(fy), "2026-02-10")).toBe(
      "2025-04-01/2026-03-31",
    );
    expect(at(rangePresets.thisYear(fy), "2026-03-31")).toBe(
      "2025-04-01/2026-03-31",
    );
    expect(at(rangePresets.thisYear(fy), "2026-04-01")).toBe(
      "2026-04-01/2027-03-31",
    );
    expect(at(rangePresets.lastYear(fy), "2026-04-01")).toBe(
      "2025-04-01/2026-03-31",
    );
    // Q1 is April–June; Q4 January–March.
    expect(at(rangePresets.thisQuarter(fy), "2026-03-31")).toBe(
      "2026-01-01/2026-03-31",
    );
    expect(at(rangePresets.thisQuarter(fy), "2026-04-01")).toBe(
      "2026-04-01/2026-06-30",
    );
    expect(at(rangePresets.lastQuarter(fy), "2026-04-01")).toBe(
      "2026-01-01/2026-03-31",
    );
    // A leap February inside the fiscal year.
    const leap = rangePresets.thisYear(fy).range("2028-02-29", ISO);
    expect(leap).toEqual({ start: "2027-04-01", end: "2028-03-31" });
    expect(rangeDays(leap)).toBe(366);
  });

  it("fiscal years starting in July, at 30 June and 1 July", () => {
    const fy = { fiscalYearStart: 7 };
    expect(at(rangePresets.thisYear(fy), "2026-06-30")).toBe(
      "2025-07-01/2026-06-30",
    );
    expect(at(rangePresets.thisYear(fy), "2026-07-01")).toBe(
      "2026-07-01/2027-06-30",
    );
    expect(at(rangePresets.thisQuarter(fy), "2026-06-30")).toBe(
      "2026-04-01/2026-06-30",
    );
    expect(at(rangePresets.thisQuarter(fy), "2026-07-01")).toBe(
      "2026-07-01/2026-09-30",
    );
    expect(
      at(rangePresets.fiscalYear({ startMonth: 7, offset: -1 }), "2026-07-01"),
    ).toBe("2025-07-01/2026-06-30");
    expect(
      at(rangePresets.fiscalYear({ startMonth: 7, offset: 1 }), "2026-06-30"),
    ).toBe("2026-07-01/2027-06-30");
    expect(rangePresets.fiscalYear({ startMonth: 7 }).id).toBe(
      "this-fiscal-year",
    );
    expect(rangePresets.fiscalYear({ startMonth: 7, offset: -1 }).id).toBe(
      "last-fiscal-year",
    );
    expect(rangePresets.fiscalYear({ startMonth: 7, offset: 2 }).id).toBe(
      "fiscal-year+2",
    );
    expect(() => rangePresets.thisYear({ fiscalYearStart: 13 })).toThrow(
      RangeError,
    );
  });

  it("business periods from the 1st, 21st, 29th and 31st", () => {
    expect(periodContaining("2026-11-16", 1)).toEqual({
      start: "2026-11-01",
      end: "2026-11-30",
    });
    expect(periodContaining("2026-11-20", 21)).toEqual({
      start: "2026-10-21",
      end: "2026-11-20",
    });
    expect(periodContaining("2026-11-21", 21)).toEqual({
      start: "2026-11-21",
      end: "2026-12-20",
    });
    expect(periodContaining("2026-01-05", 21)).toEqual({
      start: "2025-12-21",
      end: "2026-01-20",
    });
    // 29 in a common February starts on the 28th.
    expect(periodContaining("2026-02-28", 29)).toEqual({
      start: "2026-02-28",
      end: "2026-03-28",
    });
    expect(periodContaining("2026-02-27", 29)).toEqual({
      start: "2026-01-29",
      end: "2026-02-27",
    });
    expect(periodContaining("2028-02-29", 29)).toEqual({
      start: "2028-02-29",
      end: "2028-03-28",
    });
    // 31: a month's last day where it has no 31st.
    expect(periodContaining("2026-02-28", 31)).toEqual({
      start: "2026-02-28",
      end: "2026-03-30",
    });
    expect(periodContaining("2026-03-30", 31)).toEqual({
      start: "2026-02-28",
      end: "2026-03-30",
    });
    expect(periodContaining("2026-03-31", 31)).toEqual({
      start: "2026-03-31",
      end: "2026-04-29",
    });
    expect(periodContaining("2026-04-30", 31)).toEqual({
      start: "2026-04-30",
      end: "2026-05-30",
    });
    expect(at(rangePresets.period({ startDay: 21 }), "2026-11-16")).toBe(
      "2026-10-21/2026-11-20",
    );
    expect(
      at(rangePresets.period({ startDay: 21, offset: -1 }), "2026-11-16"),
    ).toBe("2026-09-21/2026-10-20");
    expect(
      at(rangePresets.period({ startDay: 31, offset: 1 }), "2026-01-31"),
    ).toBe("2026-02-28/2026-03-30");
    expect(rangePresets.period({ startDay: 21 }).id).toBe("period");
    expect(rangePresets.period({ startDay: 21, offset: -1 }).id).toBe(
      "last-period",
    );
  });

  it("periods meet without a gap or an overlap through a leap year", () => {
    for (const sd of [1, 21, 29, 31]) {
      let p = periodContaining("2027-12-15", sd);
      for (let k = 0; k < 30; k++) {
        const next = periodContaining(
          new Date(Date.parse(`${p.end}T00:00Z`) + 86_400_000)
            .toISOString()
            .slice(0, 10),
          sd,
        );
        expect(
          Date.parse(next.start) - Date.parse(p.end),
          `${sd} ${p.end}`,
        ).toBe(86_400_000);
        p = next;
      }
    }
  });

  it("takes the caller's id and label", () => {
    const p = rangePresets.thisYear({
      fiscalYearStart: 4,
      id: "fy",
      label: "Financial year",
    });
    expect(p.id).toBe("fy");
    expect(p.label).toBe("Financial year");
    expect("label" in rangePresets.thisWeek()).toBe(false);
  });
});

describe("intervals", () => {
  it("round-trips closed and open ranges", () => {
    for (const r of [
      { start: "2026-11-01", end: "2026-11-30" },
      { start: "2026-11-01", end: null },
      { start: null, end: "2026-11-30" },
      { start: null, end: null },
    ])
      expect(decodeInterval(encodeInterval(r))).toEqual(r);
    expect(encodeInterval({ start: "2026-11-01", end: null })).toBe(
      "2026-11-01/..",
    );
    expect(decodeInterval("2026-11-01/")).toEqual({
      start: "2026-11-01",
      end: null,
    });
  });
  it("refuses what is not an interval, and a reversed one", () => {
    for (const s of [
      "",
      "2026-11-01",
      "2026-11-30/2026-11-01",
      "2026-02-30/..",
      "a/b",
      "1/2/3",
    ])
      expect(decodeInterval(s), s).toBeNull();
  });
  it("counts days inclusively", () => {
    expect(rangeDays({ start: "2026-11-01", end: "2026-11-30" })).toBe(30);
    expect(rangeDays({ start: "2026-11-01", end: "2026-11-01" })).toBe(1);
  });
});

describe("formatDateRange", () => {
  const GOLDEN: Array<[string, string, string, string]> = [
    ["en-US", "2026-11-03", "2026-11-30", "Nov 3 – 30, 2026"],
    ["en-US", "2026-11-03", "2027-01-04", "Nov 3, 2026 – Jan 4, 2027"],
    ["de-DE", "2026-11-03", "2026-11-30", "03.–30.11.2026"],
    ["de-DE", "2026-11-03", "2026-12-04", "03.11. – 04.12.2026"],
    ["ja-JP", "2026-11-03", "2026-11-30", "2026/11/03～2026/11/30"],
    ["en-US", "2026-11-03", "2026-11-03", "Nov 3, 2026"],
  ];
  for (const [locale, start, end, text] of GOLDEN)
    it(`${locale} ${start}…${end}`, () => {
      expect(plain(formatDateRange({ start, end }, { locale }))).toBe(text);
    });
  it("writes open ends with the words given", () => {
    expect(
      formatDateRange({ start: "2026-11-03", end: null }, { locale: "en-US" }),
    ).toBe("from Nov 3, 2026");
    expect(
      formatDateRange({ start: null, end: "2026-11-03" }, { locale: "en-US" }),
    ).toBe("until Nov 3, 2026");
    expect(
      formatDateRange(
        { start: "2026-11-03", end: null },
        { locale: "de-DE", open: { before: "bis {date}", after: "ab {date}" } },
      ),
    ).toBe("ab 03.11.2026");
    expect(
      formatDateRange({ start: null, end: null }, { locale: "en-US" }),
    ).toBe("");
  });
});

describe("readDateRangeForm", () => {
  const form = (entries: Array<[string, string]>) => {
    const f = new FormData();
    for (const [k, v] of entries) f.append(k, v);
    return f;
  };
  const o = { locale: "de-DE", today: "2026-11-16" };

  it("reads one interval", () => {
    expect(
      readDateRangeForm(form([["r", "2026-11-01/2026-11-30"]]), "r", o),
    ).toEqual({
      value: { start: "2026-11-01", end: "2026-11-30" },
      problem: null,
    });
    expect(
      readDateRangeForm(form([["r", "2026-11-01/.."]]), "r", o).value,
    ).toEqual({
      start: "2026-11-01",
      end: null,
    });
    expect(readDateRangeForm(form([["r", "soon"]]), "r", o).problem).toBe(
      "invalid",
    );
    expect(readDateRangeForm(form([]), "r", o)).toEqual({
      value: { start: null, end: null },
      problem: null,
    });
  });

  it("reads two typed dates in the locale's order", () => {
    expect(
      readDateRangeForm(
        form([
          ["r", "03/04/2026"],
          ["r", "03/20/2026"],
        ]),
        "r",
        { ...o, locale: "en-US" },
      ).value,
    ).toEqual({ start: "2026-03-04", end: "2026-03-20" });
  });

  it("reads two typed dates", () => {
    expect(
      readDateRangeForm(
        form([
          ["r", "1.11.2026"],
          ["r", "30.11.2026"],
        ]),
        "r",
        o,
      ),
    ).toEqual({
      value: { start: "2026-11-01", end: "2026-11-30" },
      problem: null,
    });
    expect(
      readDateRangeForm(
        form([
          ["r", "yesterday"],
          ["r", ""],
        ]),
        "r",
        o,
      ).value,
    ).toEqual({
      start: "2026-11-15",
      end: null,
    });
    expect(
      readDateRangeForm(
        form([
          ["r", "31.02.2026"],
          ["r", ""],
        ]),
        "r",
        o,
      ).problem,
    ).toBe("invalid");
  });

  it("reads an end without its year as the field does, from the start", () => {
    const ends = (start: string, end: string) =>
      readDateRangeForm(
        form([
          ["r", start],
          ["r", end],
        ]),
        "r",
        o,
      );
    expect(ends("05.06.2025", "15.7.").value.end).toBe("2025-07-15");
    expect(ends("28.12.2027", "3.1.").value.end).toBe("2028-01-03");
    // Eleven months on is no guess for a year nobody typed.
    expect(ends("05.08.2026", "15.7.").problem).toBe("end-before-start");
  });

  it("reads the start and end pair", () => {
    const names = { startName: "from", endName: "to" };
    expect(
      readDateRangeForm(
        form([
          ["from", "2026-11-01"],
          ["to", "30.11.2026"],
        ]),
        names,
        o,
      ),
    ).toEqual({
      value: { start: "2026-11-01", end: "2026-11-30" },
      problem: null,
    });
  });

  it("reports an end before the start, never swaps it", () => {
    expect(
      readDateRangeForm(
        form([
          ["r", "30.11.2026"],
          ["r", "1.11.2026"],
        ]),
        "r",
        o,
      ),
    ).toEqual({
      value: { start: "2026-11-30", end: "2026-11-01" },
      problem: "end-before-start",
    });
    expect(
      readDateRangeForm(form([["r", "2026-11-30/2026-11-01"]]), "r", o).problem,
    ).toBe("end-before-start");
  });
});

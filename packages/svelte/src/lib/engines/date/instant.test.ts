// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  elapsedMinutes,
  formatInstant,
  formatInstantToParts,
  formatTimeRange,
  fromInstant,
  instantMs,
  instantOf,
  isValidInstant,
  nowInstant,
  offsetAt,
  readDateTimeForm,
  readTimeRangeForm,
  reresolve,
  resolveWall,
  startOfDayIn,
  toInstant,
  toZoned,
  transitionsBetween,
  zoneLabel,
  zoneOf,
  type InstantFormatOptions,
} from "./instant";

const plain = (s: string) => s.replace(/[\u00a0\u2009\u202f]/g, " ");

const ZONES = [
  "Europe/Berlin",
  "America/New_York",
  "America/Santiago",
  "Australia/Lord_Howe",
  "Asia/Kolkata",
  "Asia/Kathmandu",
  "America/St_Johns",
  "Pacific/Chatham",
  "Africa/Casablanca",
  "Pacific/Apia",
  "UTC",
];

/** A seeded generator, so a failing case can be rerun. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe("instants", () => {
  it("validates and reads", () => {
    expect(isValidInstant("2026-10-25T02:30+02:00")).toBe(true);
    expect(isValidInstant("2026-10-25T02:30:15.250Z")).toBe(true);
    expect(isValidInstant("2026-02-30T02:30+02:00")).toBe(false);
    expect(isValidInstant("2026-10-25T24:00+02:00")).toBe(false);
    expect(isValidInstant("2026-10-25T02:30")).toBe(false);
    expect(isValidInstant("2026-10-25")).toBe(false);
    expect(instantMs("2026-10-25T02:30+02:00")).toBe(
      Date.UTC(2026, 9, 25, 0, 30),
    );
    expect(instantMs("2026-10-25T02:30+02:00[Europe/Berlin]")).toBe(
      Date.UTC(2026, 9, 25, 0, 30),
    );
    expect(() => instantMs("soon")).toThrow(RangeError);
  });

  it("knows offsets, half-hour and 45-minute zones included", () => {
    const jan = Date.UTC(2026, 0, 15, 12);
    const jul = Date.UTC(2026, 6, 15, 12);
    expect(offsetAt(jan, "Europe/Berlin")).toBe(60);
    expect(offsetAt(jul, "Europe/Berlin")).toBe(120);
    expect(offsetAt(jul, "America/New_York")).toBe(-240);
    expect(offsetAt(jan, "Asia/Kolkata")).toBe(330);
    expect(offsetAt(jan, "Asia/Kathmandu")).toBe(345);
    expect(offsetAt(jan, "Pacific/Chatham")).toBe(825);
    expect(offsetAt(jan, "America/St_Johns")).toBe(-210);
  });

  it("round-trips 2,000 random instants through the wall clock in every zone", () => {
    const next = rng(9557);
    const from = Date.UTC(2025, 0, 1);
    const to = Date.UTC(2028, 0, 1);
    for (let k = 0; k < 2000; k++) {
      const ms = Math.floor((from + next() * (to - from)) / 60_000) * 60_000;
      const zone = ZONES[k % ZONES.length]!;
      const wall = fromInstant(new Date(ms), zone);
      const r = resolveWall(wall.date, wall.time, zone);
      // A wall time that exists once gives the instant back; in an overlap
      // the instant is one of the two.
      const back =
        r.kind === "exact"
          ? [r.instant]
          : r.kind === "overlap"
            ? [r.earlier, r.later]
            : [];
      expect(
        back.map(instantMs),
        `${zone} ${wall.date}T${wall.time}`,
      ).toContain(ms);
      expect(
        toInstant(
          wall.date,
          wall.time,
          zone,
          r.kind === "overlap" && instantMs(r.later) === ms
            ? "later"
            : "earlier",
        ),
      ).toBe(back.find((b) => instantMs(b) === ms));
    }
  });

  it("resolves a gap and an overlap in Berlin", () => {
    expect(resolveWall("2026-03-29", "02:30", "Europe/Berlin")).toEqual({
      kind: "gap",
      before: "2026-03-29T01:30+01:00",
      after: "2026-03-29T03:30+02:00",
      skippedMinutes: 60,
      suggestion: "03:30",
      suggestionDate: "2026-03-29",
    });
    expect(resolveWall("2026-10-25", "02:30", "Europe/Berlin")).toEqual({
      kind: "overlap",
      earlier: "2026-10-25T02:30+02:00",
      later: "2026-10-25T02:30+01:00",
    });
    expect(toInstant("2026-10-25", "02:30", "Europe/Berlin")).toBe(
      "2026-10-25T02:30+02:00",
    );
    expect(toInstant("2026-10-25", "02:30", "Europe/Berlin", "later")).toBe(
      "2026-10-25T02:30+01:00",
    );
    expect(
      toInstant("2026-10-25", "02:30", "Europe/Berlin", "reject"),
    ).toBeNull();
    expect(toInstant("2026-03-29", "02:30", "Europe/Berlin")).toBe(
      "2026-03-29T03:30+02:00",
    );
    expect(
      toInstant("2026-03-29", "02:30", "Europe/Berlin", "reject"),
    ).toBeNull();
  });

  it("finds every transition of 2025–2027 in the zone set and resolves around each", () => {
    let total = 0;
    for (const zone of ZONES) {
      const list = transitionsBetween(
        "2025-01-01T00:00Z",
        "2028-01-01T00:00Z",
        zone,
      );
      if (zone === "Europe/Berlin" || zone === "America/New_York")
        expect(list).toHaveLength(6);
      if (zone === "UTC" || zone === "Asia/Kolkata")
        expect(list).toHaveLength(0);
      for (const t of list) {
        total++;
        const at = instantMs(t.at);
        expect(offsetAt(at, zone)).toBe(t.toOffset);
        expect(offsetAt(at - 1000, zone)).toBe(t.fromOffset);
        // Real minutes across the change: an hour on the clock either side.
        expect(
          elapsedMinutes(new Date(at - 3_600_000), new Date(at + 3_600_000)),
        ).toBe(120);
        const delta = t.toOffset - t.fromOffset;
        // A wall time inside the jump: in the old offset for a gap (the
        // clock never shows it), in the new one for an overlap (shown twice).
        const inside =
          delta > 0
            ? at + Math.floor(delta / 2) * 60_000 + t.fromOffset * 60_000
            : at + Math.floor(-delta / 2) * 60_000 + t.toOffset * 60_000;
        const iso = new Date(inside).toISOString();
        const date = iso.slice(0, 10);
        const time = iso.slice(11, 16);
        const r = resolveWall(date, time, zone);
        if (delta > 0) {
          expect(r.kind, `${zone} gap ${t.at}`).toBe("gap");
          if (r.kind === "gap") {
            expect(r.skippedMinutes).toBe(delta);
            expect(fromInstant(r.after, zone).time.slice(0, 5)).toBe(
              r.suggestion,
            );
          }
        } else {
          expect(r.kind, `${zone} overlap ${t.at}`).toBe("overlap");
          if (r.kind === "overlap")
            expect(elapsedMinutes(r.earlier, r.later)).toBe(-delta);
        }
      }
    }
    expect(total).toBeGreaterThan(30);
  });

  it(
    "narrows a change between bounds that are not whole seconds (no endless bisection)",
    { timeout: 2000 },
    () => {
      expect(
        transitionsBetween(
          "2026-03-29T00:59:58.5Z",
          "2026-03-29T01:00:00Z",
          "Europe/Berlin",
        ),
      ).toEqual([
        { at: "2026-03-29T03:00+02:00", fromOffset: 60, toOffset: 120 },
      ]);
      expect(
        transitionsBetween(
          "2026-03-29T00:59:59.25Z",
          "2026-03-29T01:00:00.75Z",
          "Europe/Berlin",
        ),
      ).toHaveLength(1);
    },
  );

  it("starts a day whose midnight was skipped at the end of the gap (America/Santiago)", () => {
    const list = transitionsBetween(
      "2026-01-01T00:00Z",
      "2027-01-01T00:00Z",
      "America/Santiago",
    );
    const spring = list.find((t) => t.toOffset > t.fromOffset)!;
    const day = fromInstant(spring.at, "America/Santiago").date;
    const r = resolveWall(day, "00:00", "America/Santiago");
    expect(r.kind).toBe("gap");
    expect(startOfDayIn(day, "America/Santiago")).toBe(
      r.kind === "gap" ? r.after : "",
    );
    expect(
      fromInstant(startOfDayIn(day, "America/Santiago"), "America/Santiago")
        .time,
    ).toBe("01:00");
  });

  it("never throws on the day Pacific/Apia skipped", () => {
    for (const time of ["00:00", "12:00", "23:59"]) {
      const r = resolveWall("2011-12-30", time, "Pacific/Apia");
      expect(r.kind).toBe("gap");
      if (r.kind === "gap") {
        expect(r.skippedMinutes).toBe(1440);
        expect(r.suggestion).toBe(time);
        expect(r.suggestionDate).toBe("2011-12-31");
        expect(fromInstant(r.after, "Pacific/Apia").date).toBe("2011-12-31");
      }
    }
    expect(
      fromInstant(startOfDayIn("2011-12-30", "Pacific/Apia"), "Pacific/Apia")
        .date,
    ).toBe("2011-12-31");
  });

  it("measures real minutes across a DST night", () => {
    expect(
      elapsedMinutes("2026-10-24T22:00+02:00", "2026-10-25T06:00+01:00"),
    ).toBe(9 * 60);
    expect(
      elapsedMinutes("2026-03-28T22:00+01:00", "2026-03-29T06:00+02:00"),
    ).toBe(7 * 60);
  });

  it("writes now with the zone's offset", () => {
    const now = new Date(Date.UTC(2026, 10, 16, 13, 42));
    expect(nowInstant(now, "Europe/Berlin")).toBe("2026-11-16T14:42+01:00");
    expect(nowInstant(now, "UTC")).toBe("2026-11-16T13:42+00:00");
  });

  it("names the zone", () => {
    expect(zoneLabel("2026-01-15T12:00Z", "America/New_York", "en-US")).toBe(
      "EST",
    );
    expect(zoneLabel("2026-01-15T12:00Z", "Asia/Kolkata", "en-US")).toBe(
      "GMT+5:30",
    );
  });
});

describe("RFC 9557", () => {
  it("round-trips instant and zone", () => {
    const z = toZoned("2026-10-25T00:30Z", "Europe/Berlin");
    expect(z).toBe("2026-10-25T02:30+02:00[Europe/Berlin]");
    expect(instantOf(z)).toBe("2026-10-25T02:30+02:00");
    expect(zoneOf(z)).toBe("Europe/Berlin");
    expect(instantOf("2026-10-25T02:30+02:00")).toBe("2026-10-25T02:30+02:00");
    expect(zoneOf("2026-10-25T02:30+02:00")).toBeNull();
    expect(zoneOf("2026-10-25T02:30+02:00[!Europe/Berlin][u-ca=iso8601]")).toBe(
      "Europe/Berlin",
    );
    expect(
      instantOf("2026-10-25T02:30+02:00[Europe/Berlin][u-ca=iso8601]"),
    ).toBe("2026-10-25T02:30+02:00");
    for (const zone of ZONES) {
      const zz = toZoned(new Date(Date.UTC(2026, 6, 1, 9, 15)), zone);
      expect(instantMs(zz)).toBe(Date.UTC(2026, 6, 1, 9, 15));
      expect(zoneOf(zz)).toBe(zone);
      expect(reresolve(zz)).toEqual({ kind: "exact", instant: instantOf(zz) });
    }
  });

  it("re-resolves a stored value after the zone's rules changed: same wall time, new offset", () => {
    // Stored when the zone was (say) at +03:00 in summer; its rules now give +02:00.
    expect(reresolve("2026-07-01T12:00+03:00[Europe/Berlin]")).toEqual({
      kind: "exact",
      instant: "2026-07-01T12:00+02:00",
    });
    expect(reresolve("2026-03-29T02:30+01:00[Europe/Berlin]").kind).toBe("gap");
    expect(reresolve("2026-10-25T02:30+02:00[Europe/Berlin]").kind).toBe(
      "overlap",
    );
    expect(reresolve("2026-07-01T12:00+03:00")).toEqual({
      kind: "exact",
      instant: "2026-07-01T12:00+03:00",
    });
  });
});

describe("formatInstant", () => {
  const base = (o: Partial<InstantFormatOptions>): InstantFormatOptions => ({
    locale: "en-US",
    timeZone: "Europe/Berlin",
    hourCycle: 24,
    ...o,
  });
  const I = "2026-11-03T13:05Z";
  const D = new Date(Date.UTC(2026, 10, 3, 13, 5));

  const GOLDEN: Array<[Partial<InstantFormatOptions>, string]> = [
    [{}, "Nov 3, 2026, 14:05"],
    [{ hourCycle: 12 }, "Nov 3, 2026, 2:05 PM"],
    [{ locale: "de-DE" }, "03.11.2026, 14:05"],
    [{ locale: "de-DE", dateStyle: "long" }, "3. November 2026 um 14:05"],
    [{ locale: "ja-JP" }, "2026/11/03 14:05"],
    [{ locale: "ja-JP", hourCycle: 12 }, "2026/11/03 午後2:05"],
    [{ dateStyle: null }, "14:05"],
    [{ timeStyle: null }, "Nov 3, 2026"],
    [{ contextZone: "America/New_York" }, "Nov 3, 2026, 14:05 GMT+1"],
    [{ contextZone: "Europe/Berlin" }, "Nov 3, 2026, 14:05"],
    [{ withZone: "always", locale: "en-GB" }, "3 Nov 2026, 14:05 CET"],
    [{ withZone: "never", contextZone: "UTC" }, "Nov 3, 2026, 14:05"],
  ];
  for (const [o, text] of GOLDEN) {
    it(`${JSON.stringify(o)} → ${text}, for an Instant and the equal Date`, () => {
      expect(plain(formatInstant(I, base(o)))).toBe(text);
      expect(plain(formatInstant(D, base(o)))).toBe(text);
    });
  }

  it("formats a PlainDate as a date only, in no zone", () => {
    expect(
      plain(
        formatInstant("2026-11-03", base({ timeZone: "Pacific/Kiritimati" })),
      ),
    ).toBe("Nov 3, 2026");
    expect(formatInstant("2026-11-03", base({ locale: "de-DE" }))).toBe(
      "03.11.2026",
    );
  });

  it("gives the zone as a timeZoneName part", () => {
    const parts = formatInstantToParts(I, base({ withZone: "always" }));
    expect(parts.at(-1)).toEqual({ type: "timeZoneName", value: "GMT+1" });
  });
});

describe("formatTimeRange", () => {
  const o = (
    x: Partial<InstantFormatOptions> & { dayShift?: "suffix" | "date" } = {},
  ) => ({
    locale: "en-GB",
    timeZone: "Europe/Berlin",
    hourCycle: 24 as const,
    ...x,
  });
  it("writes a night shift with a day suffix", () => {
    const s = "2026-11-03T21:00Z";
    const e = "2026-11-04T05:00Z";
    expect(plain(formatTimeRange(s, e, o()))).toBe("22:00–06:00 +1");
    expect(
      plain(
        formatTimeRange(new Date(instantMs(s)), new Date(instantMs(e)), o()),
      ),
    ).toBe("22:00–06:00 +1");
    expect(plain(formatTimeRange(s, e, o({ locale: "de-DE" })))).toBe(
      "22:00–06:00 Uhr +1",
    );
  });
  it("writes both times of a span whose ends show the same time", () => {
    expect(
      plain(formatTimeRange("2026-11-03T21:00Z", "2026-11-04T21:00Z", o())),
    ).toBe("22:00–22:00 +1");
    expect(
      plain(formatTimeRange("2026-11-03T21:00Z", "2026-11-05T21:00Z", o())),
    ).toBe("22:00–22:00 +2");
  });
  it("writes a span within a day as times", () => {
    expect(
      plain(formatTimeRange("2026-11-03T08:00Z", "2026-11-03T16:00Z", o())),
    ).toBe("09:00–17:00");
    expect(
      plain(
        formatTimeRange(
          "2026-11-03T08:00Z",
          "2026-11-03T16:00Z",
          o({ locale: "en-US", hourCycle: 12 }),
        ),
      ),
    ).toBe("9:00 AM – 5:00 PM");
  });
  it("writes both dates with dayShift date", () => {
    expect(
      plain(
        formatTimeRange(
          "2026-11-03T21:00Z",
          "2026-11-04T05:00Z",
          o({ locale: "en-US", dayShift: "date" }),
        ),
      ),
    ).toBe("Nov 3, 2026, 22:00 – Nov 4, 2026, 06:00");
    expect(
      plain(
        formatTimeRange(
          "2026-11-03T21:00Z",
          "2026-11-04T05:00Z",
          o({ locale: "ja-JP", dayShift: "date" }),
        ),
      ),
    ).toBe("2026/11/03 22:00～2026/11/04 6:00");
  });
});

function form(entries: Array<[string, string]>): FormData {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
}

describe("readDateTimeForm", () => {
  const o = { timeZone: "Europe/Berlin", locale: "de-DE", today: "2026-11-16" };
  it("reads one value as an instant", () => {
    expect(
      readDateTimeForm(form([["at", "2026-11-16T07:42+01:00"]]), "at", o),
    ).toEqual({
      value: "2026-11-16T07:42+01:00",
      resolution: "exact",
    });
    expect(
      readDateTimeForm(
        form([["at", "2026-11-16T07:42+01:00[Europe/Berlin]"]]),
        "at",
        o,
      ).value,
    ).toBe("2026-11-16T07:42+01:00");
    expect(
      readDateTimeForm(form([["at", "tomorrow"]]), "at", o).resolution,
    ).toBe("invalid");
    expect(readDateTimeForm(form([]), "at", o)).toEqual({
      value: null,
      resolution: "empty",
    });
    expect(
      readDateTimeForm(
        form([
          ["at", ""],
          ["at", ""],
        ]),
        "at",
        o,
      ).resolution,
    ).toBe("empty");
  });
  it("reads two texts as date and time in the zone", () => {
    expect(
      readDateTimeForm(
        form([
          ["at", "16.11.2026"],
          ["at", "930"],
        ]),
        "at",
        o,
      ),
    ).toEqual({
      value: "2026-11-16T09:30+01:00",
      resolution: "exact",
    });
    expect(
      readDateTimeForm(
        form([
          ["at", "2026-07-01"],
          ["at", "9pm"],
        ]),
        "at",
        o,
      ).value,
    ).toBe("2026-07-01T21:00+02:00");
  });
  it("reads a typed date in the locale's order", () => {
    expect(
      readDateTimeForm(
        form([
          ["at", "03/04/2026"],
          ["at", "10:00"],
        ]),
        "at",
        { ...o, locale: "en-US" },
      ).value,
    ).toBe("2026-03-04T10:00+01:00");
  });
  it("moves a gap on and reports it; picks in an overlap", () => {
    expect(
      readDateTimeForm(
        form([
          ["at", "29.03.2026"],
          ["at", "2:30"],
        ]),
        "at",
        o,
      ),
    ).toEqual({
      value: "2026-03-29T03:30+02:00",
      resolution: "gap-shifted",
    });
    expect(
      readDateTimeForm(
        form([
          ["at", "25.10.2026"],
          ["at", "2:30"],
        ]),
        "at",
        o,
      ),
    ).toEqual({
      value: "2026-10-25T02:30+02:00",
      resolution: "earlier",
    });
    expect(
      readDateTimeForm(
        form([
          ["at", "25.10.2026"],
          ["at", "2:30"],
        ]),
        "at",
        { ...o, pick: "later" },
      ),
    ).toEqual({
      value: "2026-10-25T02:30+01:00",
      resolution: "later",
    });
    expect(
      readDateTimeForm(
        form([
          ["at", "29.03.2026"],
          ["at", "2:30"],
        ]),
        "at",
        { ...o, pick: "reject" },
      ).resolution,
    ).toBe("invalid");
  });
});

describe("readTimeRangeForm", () => {
  const o = { timeZone: "Europe/Berlin", locale: "de-DE", today: "2026-11-16" };
  it("reads one interval of instants, open ends included", () => {
    expect(
      readTimeRangeForm(
        form([["shift", "2026-11-16T22:00+01:00/2026-11-17T06:00+01:00"]]),
        "shift",
        o,
      ),
    ).toEqual({
      value: { start: "2026-11-16T22:00+01:00", end: "2026-11-17T06:00+01:00" },
      problem: null,
    });
    expect(
      readTimeRangeForm(
        form([["shift", "2026-11-16T22:00+01:00/.."]]),
        "shift",
        o,
      ),
    ).toEqual({
      value: { start: "2026-11-16T22:00+01:00", end: null },
      problem: null,
    });
    expect(
      readTimeRangeForm(
        form([["shift", "2026-11-16T22:00+01:00/2026-11-16T21:00+01:00"]]),
        "shift",
        o,
      ).problem,
    ).toBe("end-not-after-start");
    expect(
      readTimeRangeForm(form([["shift", "nonsense"]]), "shift", o).problem,
    ).toBe("invalid");
  });
  it("reads date, start and end texts, overnight", () => {
    expect(
      readTimeRangeForm(
        form([
          ["shift", "16.11.2026"],
          ["shift", "22"],
          ["shift", "6"],
        ]),
        "shift",
        o,
      ),
    ).toEqual({
      value: { start: "2026-11-16T22:00+01:00", end: "2026-11-17T06:00+01:00" },
      problem: null,
    });
    expect(
      readTimeRangeForm(
        form([
          ["shift", "9"],
          ["shift", "24:00"],
        ]),
        "shift",
        { ...o, day: "2026-11-16" },
      ).value,
    ).toEqual({
      start: "2026-11-16T09:00+01:00",
      end: "2026-11-17T00:00+01:00",
    });
    expect(
      readTimeRangeForm(
        form([
          ["shift", "9"],
          ["shift", "17"],
        ]),
        "shift",
        o,
      ).problem,
    ).toBe("invalid");
  });
  it("holds the longest duration and reports a gap", () => {
    expect(
      readTimeRangeForm(
        form([
          ["shift", "9"],
          ["shift", "9"],
        ]),
        "shift",
        { ...o, day: "2026-11-16", maxDuration: 600 },
      ).problem,
    ).toBe("too-long");
    expect(
      readTimeRangeForm(
        form([
          ["shift", "29.03.2026"],
          ["shift", "2:30"],
          ["shift", "6"],
        ]),
        "shift",
        o,
      ),
    ).toEqual({
      value: { start: "2026-03-29T03:30+02:00", end: "2026-03-29T06:00+02:00" },
      problem: "gap",
    });
  });
  it("reads the start and end pair", () => {
    const names = { startName: "from", endName: "to" };
    expect(
      readTimeRangeForm(
        form([
          ["from", "2026-11-16T08:00+01:00"],
          ["to", "2026-11-16T16:30+01:00"],
        ]),
        names,
        o,
      ),
    ).toEqual({
      value: { start: "2026-11-16T08:00+01:00", end: "2026-11-16T16:30+01:00" },
      problem: null,
    });
    expect(
      readTimeRangeForm(
        form([
          ["from", "8"],
          ["to", "16:30"],
        ]),
        names,
        { ...o, day: "2026-11-16" },
      ).value,
    ).toEqual({
      start: "2026-11-16T08:00+01:00",
      end: "2026-11-16T16:30+01:00",
    });
  });
});

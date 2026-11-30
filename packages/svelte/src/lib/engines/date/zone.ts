/**
 * Calendar days in a named time zone: the date engine's only clock-facing
 * module.
 *
 * An ISO calendar date (`YYYY-MM-DD`) carries no zone, so the rest of the
 * engine handles dates as strings and never asks the runtime what day it is.
 * Which day "today" is depends on WHERE the day is counted, and that is the
 * app's answer, not the engine's: every function here takes the IANA zone
 * explicitly. A component reads it from AuroraContext; the reference app counts in
 * Europe/Berlin (its zone constant and its booking year stay in the app).
 *
 * `Intl.DateTimeFormat` with `timeZone` is the one stdlib path that knows IANA
 * zones, DST included, without a time-zone library. Never
 * `new Date().toISOString().slice(0, 10)`: that is the UTC day, which differs
 * from the Berlin day for one or two hours every night.
 */

// en-CA formats a date as YYYY-MM-DD; one formatter per zone, built once.
const ymdFormats = new Map<string, Intl.DateTimeFormat>();
const yearFormats = new Map<string, Intl.DateTimeFormat>();

function ymdFormat(timeZone: string): Intl.DateTimeFormat {
  let f = ymdFormats.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    ymdFormats.set(timeZone, f);
  }
  return f;
}

function yearFormat(timeZone: string): Intl.DateTimeFormat {
  let f = yearFormats.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric" });
    yearFormats.set(timeZone, f);
  }
  return f;
}

/** The runtime's own IANA zone: what a library falls back to when nobody named one. */
export function runtimeTimeZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** The calendar day of the instant `date` in `timeZone`, as `YYYY-MM-DD`. */
export function ymdIn(date: Date, timeZone: string): string {
  return ymdFormat(timeZone).format(date);
}

/** Today in `timeZone`, as `YYYY-MM-DD`. `now` is injectable for tests. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  return ymdIn(now, timeZone);
}

/**
 * The calendar year of the instant `date` in `timeZone`. Throws on an invalid
 * date instead of returning NaN, so a bad timestamp can never become a year.
 */
export function yearIn(date: Date, timeZone: string): number {
  const year = Number.parseInt(yearFormat(timeZone).format(date), 10);
  if (!Number.isFinite(year)) {
    throw new Error(
      `yearIn: failed to derive a year from ${String(date)} in ${timeZone}`,
    );
  }
  return year;
}

/**
 * The calendar day `days` days away from the day of `date` in `timeZone`
 * (negative = past), as `YYYY-MM-DD`.
 *
 * The shift happens on a UTC-noon anchor of that day, so a DST switch inside
 * the interval can never round the result into a neighbouring day, and the
 * UTC-slice trap (the wrong day for two hours a night) never applies.
 */
export function ymdPlusDaysIn(
  days: number,
  timeZone: string,
  date: Date = new Date(),
): string {
  const [y, m, d] = ymdIn(date, timeZone).split("-").map(Number);
  const noonUtc = Date.UTC(y!, m! - 1, d!, 12, 0, 0);
  return new Date(noonUtc + days * 86_400_000).toISOString().slice(0, 10);
}

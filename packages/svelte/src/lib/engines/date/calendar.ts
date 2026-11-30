/**
 * Calendar arithmetic on ISO dates, and the year a person means when they
 * leave it out.
 *
 * An ISO calendar date carries no time zone, so it is handled as a date and
 * never as an instant: every step goes through `Date.UTC`, where the input and
 * the output are both UTC and no local offset is ever consulted. "Today" is
 * decided once, by the caller in its own zone (`todayIn(tz)`; the reference app's
 * is Europe/Berlin), and passed in.
 *
 * Pure and server-safe. `phrases.ts` (the words), the smart DateField
 * (arrow stepping, the year ghost) and the no-JS server path all read dates
 * through this module, so a phrase and a keystroke can never land on
 * different days.
 */

/** Which side of today a date the person did not finish falls on. */
export type DateDirection = "past" | "future" | "nearest";

/** `YYYY-MM-DD` → `[year, month (1-12), day]`. The caller guarantees the shape. */
export function isoParts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return [y, m, d];
}

/** Parts → `YYYY-MM-DD`, padded. Does not check that the day exists. */
export function toIso(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Days in a month (1-12), leap years included. */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** True iff the day exists in that month of that year. */
export function dayExists(year: number, month: number, day: number): boolean {
  return (
    month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)
  );
}

function fromUtc(ms: number): string {
  const dt = new Date(ms);
  return toIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** `iso` plus `n` days (negative steps back). */
export function addDays(iso: string, n: number): string {
  const [y, m, d] = isoParts(iso);
  return fromUtc(Date.UTC(y, m - 1, d + n));
}

/**
 * `iso` plus `n` calendar months, CLAMPED to the target month's last day:
 * 31.03. minus one month is 28.02. (29.02. in a leap year), never 03.03.
 * which is where `Date` arithmetic would overflow to.
 */
export function addMonths(iso: string, n: number): string {
  const [y, m, d] = isoParts(iso);
  const total = y * 12 + (m - 1) + n;
  const year = Math.floor(total / 12);
  const month = total - year * 12 + 1;
  return toIso(year, month, Math.min(d, daysInMonth(year, month)));
}

/** `iso` plus `n` years, clamped the same way (29.02.2028 + 1 year = 28.02.2029). */
export function addYears(iso: string, n: number): string {
  return addMonths(iso, n * 12);
}

/** Day of the week, 0 = Sunday … 6 = Saturday (the `Date#getDay` convention). */
export function weekdayOf(iso: string): number {
  const [y, m, d] = isoParts(iso);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  const [y1, m1, d1] = isoParts(from);
  const [y2, m2, d2] = isoParts(to);
  return Math.round(
    (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000,
  );
}

/**
 * The direction a field implies when the caller does not state one: a field
 * that ends at today or earlier holds past dates (a Beleg, a payment), a field
 * that starts at today or later holds future ones (a Frist); anything else
 * leans to the nearest reading.
 */
export function defaultDirection(
  min: string | undefined,
  max: string | undefined,
  today: string,
): DateDirection {
  if (max && max <= today) return "past";
  if (min && min >= today) return "future";
  return "nearest";
}

/** Pick past / future / nearest from the two candidates either side of today. */
function pickByDirection(
  past: string | null,
  future: string | null,
  today: string,
  direction: DateDirection,
): string | null {
  if (direction === "past") return past;
  if (direction === "future") return future;
  if (past === null) return future;
  if (future === null) return past;
  // A tie leans to the past: a date without a year is more often a receipt
  // than a deadline.
  return daysBetween(past, today) <= daysBetween(today, future) ? past : future;
}

/**
 * How far a year-less date may look for a year that has it: one year either
 * side, the field's plausible window. 29.02. typed in a common year used to
 * walk on to the nearest leap year (2.6 years back in October 2026) — a year
 * nobody thought of; it now yields `null`, and the field names the year it
 * does not exist in.
 */
const YEAR_SEARCH = 1;

/**
 * The date `day`.`month`. lands on when the person leaves the year out.
 *
 * `past`: the latest such date on or before today. `future`: the earliest on
 * or after today (today counts on both sides). `nearest`: whichever of the two
 * is closer. A date only a year more than one away has (29.02. outside a
 * leap year's reach) and a date no year has (31.02., 31.04.) yield `null`.
 */
export function inferDayMonth(
  day: number,
  month: number,
  today: string,
  direction: DateDirection,
): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (!dayExists(2000, month, day)) return null; // 2000 is a leap year: the most generous
  const [ty] = isoParts(today);
  let past: string | null = null;
  let future: string | null = null;
  for (let k = 0; k <= YEAR_SEARCH && (past === null || future === null); k++) {
    for (const year of k === 0 ? [ty] : [ty - k, ty + k]) {
      if (!dayExists(year, month, day)) continue;
      const iso = toIso(year, month, day);
      if (iso <= today && (past === null || iso > past)) past = iso;
      if (iso >= today && (future === null || iso < future)) future = iso;
    }
  }
  return pickByDirection(past, future, today, direction);
}

/**
 * The year a year-less `day`.`month`. would be read in, whether or not that
 * year has the day: the year to NAME when it does not („Den 29.02.2026
 * gibt's nicht."). Same rule as {@link inferDayMonth}, minus the calendar.
 */
export function inferYear(
  day: number,
  month: number,
  today: string,
  direction: DateDirection,
): number {
  const [ty] = isoParts(today);
  const at = (y: number) =>
    `${String(y).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const past = at(ty) <= today ? ty : ty - 1;
  const future = at(ty) >= today ? ty : ty + 1;
  if (direction === "past") return past;
  if (direction === "future") return future;
  return daysApprox(at(past), today) <= daysApprox(today, at(future))
    ? past
    : future;
}

/** Day distance between two `YYYY-MM-DD` strings that may name a day no calendar has. */
function daysApprox(from: string, to: string): number {
  const ms = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((ms(to) - ms(from)) / 86_400_000);
}

/**
 * The date a bare day (`15.`) lands on: that day of the current month, or of
 * the neighbouring month in the field's direction when the current month's
 * would be on the wrong side of today — or does not exist (31. in September).
 * Never further than ONE month away: a 31st typed on 6 October looking back
 * would otherwise land on 31 August, a month the person never thought of, so
 * it yields `null` and the field asks for the month instead. `null` also for
 * a day no month has (0., 32.).
 */
export function inferDay(
  day: number,
  today: string,
  direction: DateDirection,
): string | null {
  if (day < 1 || day > 31) return null;
  const [ty, tm] = isoParts(today);
  const candidate = (offset: number): string | null => {
    const first = addMonths(toIso(ty, tm, 1), offset);
    const [y, m] = isoParts(first);
    return dayExists(y, m, day) ? toIso(y, m, day) : null;
  };
  let past: string | null = null;
  let future: string | null = null;
  for (let k = 0; k <= 1; k++) {
    const back = candidate(-k);
    if (past === null && back !== null && back <= today) past = back;
    const ahead = candidate(k);
    if (future === null && ahead !== null && ahead >= today) future = ahead;
  }
  return pickByDirection(past, future, today, direction);
}

/**
 * The most recent (`past`) or next (`future`) given weekday, today counting,
 * or the nearer of the two. `strict` excludes today: "letzten Montag" said on
 * a Monday is a week ago, "nächsten Montag" a week ahead.
 */
export function resolveWeekday(
  weekday: number,
  today: string,
  direction: DateDirection,
  strict = false,
): string {
  const now = weekdayOf(today);
  let back = (now - weekday + 7) % 7;
  let ahead = (weekday - now + 7) % 7;
  if (strict && back === 0) back = 7;
  if (strict && ahead === 0) ahead = 7;
  const picked = pickByDirection(
    addDays(today, -back),
    addDays(today, ahead),
    today,
    direction,
  );
  // pickByDirection only returns null when a candidate is null; both exist here.
  return picked as string;
}

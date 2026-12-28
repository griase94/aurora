/**
 * Date ranges: the presets a range field or a filter offers ("this week",
 * "last quarter", a business period from the 21st to the 20th, a fiscal year
 * from April), their text, and the interval string a form posts.
 *
 * Every range is inclusive at both ends and ordered. Presets compute from
 * `today` and the week rules the caller passes; they return ids and ranges,
 * and the caller names them in its own words.
 */
import {
  addDays,
  addMonths,
  daysBetween,
  daysInMonth,
  dayExists,
  isoParts,
  toIso,
} from "./calendar.js";
import type { WeekRules } from "./locale.js";
import type { PlainDate } from "./instant.js";
import { dateOrderOf } from "./order.js";
import { parseDateText, type DatePhrasePack } from "./phrases.js";
import { startOfWeek } from "./week.js";

/** Two days, either of which may be open (a filter "from 3 Nov"). */
export interface DateRange {
  start: PlainDate | null;
  end: PlainDate | null;
}

/** A closed range: both ends set, `start <= end`. */
export interface ClosedDateRange {
  start: PlainDate;
  end: PlainDate;
}

export interface RangePreset {
  id: string;
  /** The caller's own name for it; the engine sets none. */
  label?: string;
  range(today: PlainDate, rules: WeekRules): ClosedDateRange;
}

/** `fiscalYearStart`: the month (1–12) the year starts in, default 1. Quarters count from it. */
export interface FiscalOptions {
  fiscalYearStart?: number;
  id?: string;
  label?: string;
}

function firstOfMonth(d: PlainDate): PlainDate {
  const [y, m] = isoParts(d);
  return toIso(y, m, 1);
}

function monthSpan(start: PlainDate, months: number): ClosedDateRange {
  return { start, end: addDays(addMonths(start, months), -1) };
}

function checkMonth(month: number, what: string): number {
  if (!Number.isInteger(month) || month < 1 || month > 12)
    throw new RangeError(`${what} must be a month from 1 to 12, got ${month}`);
  return month;
}

/** Months from the fiscal year's start month to the month of `d` (0–11). */
function monthsIntoYear(d: PlainDate, startMonth: number): number {
  const [, m] = isoParts(d);
  return (m - startMonth + 12) % 12;
}

function fiscalYearStartOf(
  today: PlainDate,
  startMonth: number,
  offset: number,
): PlainDate {
  const start = addMonths(
    firstOfMonth(today),
    -monthsIntoYear(today, startMonth),
  );
  return addMonths(start, offset * 12);
}

function quarterStartOf(
  today: PlainDate,
  startMonth: number,
  offset: number,
): PlainDate {
  const start = addMonths(
    firstOfMonth(today),
    -(monthsIntoYear(today, startMonth) % 3),
  );
  return addMonths(start, offset * 3);
}

/** The day `startDay` of a month, clamped to its last day (31 in February is the 28th or 29th). */
function clampedDay(year: number, month: number, startDay: number): PlainDate {
  return toIso(year, month, Math.min(startDay, daysInMonth(year, month)));
}

function periodAt(
  year: number,
  month: number,
  startDay: number,
): ClosedDateRange {
  const start = clampedDay(year, month, startDay);
  const [ny, nm] = isoParts(addMonths(toIso(year, month, 1), 1));
  return { start, end: addDays(clampedDay(ny, nm, startDay), -1) };
}

function checkStartDay(startDay: number): number {
  if (!Number.isInteger(startDay) || startDay < 1 || startDay > 31)
    throw new RangeError(`startDay must be 1 to 31, got ${startDay}`);
  return startDay;
}

/**
 * The business period that holds `d`, periods starting on `startDay` of each
 * month (21: the 21st to the 20th). A start day beyond a month's length
 * starts on its last day, so periods always meet without a gap.
 */
export function periodContaining(
  d: PlainDate,
  startDay: number,
): ClosedDateRange {
  checkStartDay(startDay);
  const [y, m] = isoParts(d);
  if (d >= clampedDay(y, m, startDay)) return periodAt(y, m, startDay);
  const [py, pm] = isoParts(addMonths(toIso(y, m, 1), -1));
  return periodAt(py, pm, startDay);
}

const preset = (
  id: string,
  label: string | undefined,
  range: RangePreset["range"],
): RangePreset => (label === undefined ? { id, range } : { id, label, range });

function offsetId(
  base: string,
  offset: number,
  names: Record<number, string>,
): string {
  return names[offset] ?? `${base}${offset > 0 ? "+" : ""}${offset}`;
}

/** The preset factories. Each `range` is computed from the `today` it is given. */
export const rangePresets = {
  today: (): RangePreset =>
    preset("today", undefined, (t) => ({ start: t, end: t })),
  yesterday: (): RangePreset =>
    preset("yesterday", undefined, (t) => {
      const y = addDays(t, -1);
      return { start: y, end: y };
    }),
  thisWeek: (): RangePreset =>
    preset("this-week", undefined, (t, r) => {
      const start = startOfWeek(t, r.firstDay);
      return { start, end: addDays(start, 6) };
    }),
  lastWeek: (): RangePreset =>
    preset("last-week", undefined, (t, r) => {
      const start = addDays(startOfWeek(t, r.firstDay), -7);
      return { start, end: addDays(start, 6) };
    }),
  thisMonth: (): RangePreset =>
    preset("this-month", undefined, (t) => monthSpan(firstOfMonth(t), 1)),
  lastMonth: (): RangePreset =>
    preset("last-month", undefined, (t) =>
      monthSpan(addMonths(firstOfMonth(t), -1), 1),
    ),
  thisQuarter: (o: FiscalOptions = {}): RangePreset => {
    const fs = checkMonth(o.fiscalYearStart ?? 1, "fiscalYearStart");
    return preset(o.id ?? "this-quarter", o.label, (t) =>
      monthSpan(quarterStartOf(t, fs, 0), 3),
    );
  },
  lastQuarter: (o: FiscalOptions = {}): RangePreset => {
    const fs = checkMonth(o.fiscalYearStart ?? 1, "fiscalYearStart");
    return preset(o.id ?? "last-quarter", o.label, (t) =>
      monthSpan(quarterStartOf(t, fs, -1), 3),
    );
  },
  thisYear: (o: FiscalOptions = {}): RangePreset => {
    const fs = checkMonth(o.fiscalYearStart ?? 1, "fiscalYearStart");
    return preset(o.id ?? "this-year", o.label, (t) =>
      monthSpan(fiscalYearStartOf(t, fs, 0), 12),
    );
  },
  lastYear: (o: FiscalOptions = {}): RangePreset => {
    const fs = checkMonth(o.fiscalYearStart ?? 1, "fiscalYearStart");
    return preset(o.id ?? "last-year", o.label, (t) =>
      monthSpan(fiscalYearStartOf(t, fs, -1), 12),
    );
  },
  /** A fiscal year with an offset: `{ startMonth: 7, offset: -1 }` is the previous July–June year. */
  fiscalYear: (o: {
    startMonth: number;
    offset?: number;
    id?: string;
    label?: string;
  }): RangePreset => {
    const sm = checkMonth(o.startMonth, "startMonth");
    const offset = o.offset ?? 0;
    const id =
      o.id ??
      offsetId("fiscal-year", offset, {
        0: "this-fiscal-year",
        [-1]: "last-fiscal-year",
      });
    return preset(id, o.label, (t) =>
      monthSpan(fiscalYearStartOf(t, sm, offset), 12),
    );
  },
  /** The last `n` days, today included. */
  lastDays: (n: number): RangePreset => {
    if (!Number.isInteger(n) || n < 1)
      throw new RangeError(
        `lastDays needs a whole number of days from 1, got ${n}`,
      );
    return preset(`last-${n}-days`, undefined, (t) => ({
      start: addDays(t, -(n - 1)),
      end: t,
    }));
  },
  /** A business period from `startDay` (see {@link periodContaining}), `offset` periods from today's. */
  period: (o: {
    startDay: number;
    offset?: number;
    id?: string;
    label?: string;
  }): RangePreset => {
    const sd = checkStartDay(o.startDay);
    const offset = o.offset ?? 0;
    const id =
      o.id ?? offsetId("period", offset, { 0: "period", [-1]: "last-period" });
    return preset(id, o.label, (t) => {
      const [y, m] = isoParts(periodContaining(t, sd).start);
      const [oy, om] = isoParts(addMonths(toIso(y, m, 1), offset));
      return periodAt(oy, om, sd);
    });
  },
};

/** Days in a closed range, both ends counted. */
export function rangeDays(r: ClosedDateRange): number {
  return daysBetween(r.start, r.end) + 1;
}

function isDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return !!m && dayExists(Number(m[1]), Number(m[2]), Number(m[3]));
}

/** The ISO 8601 interval a form posts: `"2026-11-01/2026-11-30"`, an open end `".."`. */
export function encodeInterval(r: DateRange): string {
  return `${r.start ?? ".."}/${r.end ?? ".."}`;
}

/**
 * An interval string back to a range: two dates, either of them `..` or
 * empty for an open end. `null` for anything else, and for an end before
 * the start.
 */
export function decodeInterval(s: string): DateRange | null {
  const parts = s.trim().split("/");
  if (parts.length !== 2) return null;
  const end = (p: string): PlainDate | null | undefined =>
    p === "" || p === ".." ? null : isDate(p) ? p : undefined;
  const start = end(parts[0]!);
  const last = end(parts[1]!);
  if (start === undefined || last === undefined) return null;
  if (start && last && last < start) return null;
  return { start, end: last };
}

const rangeFormats = new Map<string, Intl.DateTimeFormat>();

function rangeFormat(locale: string): Intl.DateTimeFormat {
  let f = rangeFormats.get(locale);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeZone: "UTC",
    });
    rangeFormats.set(locale, f);
  }
  return f;
}

function utc(d: PlainDate): Date {
  const [y, m, day] = isoParts(d);
  const x = new Date(0);
  x.setUTCFullYear(y, m - 1, day);
  return x;
}

/**
 * A range as the locale writes it, through `formatRange` ("Nov 3 – 30,
 * 2026"). An open range uses `open`: `after` for a range with only a start
 * ("from {date}"), `before` for one with only an end ("until {date}").
 * The English fallback is for tests and scripts: a component passes the
 * words from its messages. Both ends open is "".
 */
export function formatDateRange(
  r: DateRange,
  o: { locale: string; open?: { before: string; after: string } },
): string {
  const f = rangeFormat(o.locale);
  const open = o.open ?? { before: "until {date}", after: "from {date}" };
  if (r.start && r.end) return f.formatRange(utc(r.start), utc(r.end));
  if (r.start) return open.after.replace("{date}", f.format(utc(r.start)));
  if (r.end) return open.before.replace("{date}", f.format(utc(r.end)));
  return "";
}

export interface DateRangeFormOptions {
  locale: string;
  /** Today in the app's zone: relative words in a typed date count from it. */
  today: PlainDate;
  /** The date phrase pack (default English), or `false` for digits only. */
  phrases?: DatePhrasePack | false;
}

function readEnd(
  text: string | undefined,
  o: DateRangeFormOptions,
  start?: PlainDate | null,
): PlainDate | null | undefined {
  const t = (text ?? "").trim();
  if (t === "" || t === "..") return null;
  if (isDate(t)) return t;
  const r = parseDateText(t, {
    today: o.today,
    order: dateOrderOf(o.locale),
    ...(o.phrases !== undefined ? { phrases: o.phrases } : {}),
    ...(start ? { start } : {}),
  });
  return r.ok ? r.iso : undefined;
}

/**
 * The server's reading of a date-range field. Under one `name`: one value is
 * an interval (`start/end`, open ends `..`), two values are the start and
 * end texts the visible inputs post without JavaScript. With
 * `{ startName, endName }`: one date (or text) each. An end typed without its
 * year follows the start, as in the field. An end before the start
 * is reported, never swapped.
 */
export function readDateRangeForm(
  form: FormData,
  names: string | { startName: string; endName: string },
  o: DateRangeFormOptions,
): { value: DateRange; problem: "end-before-start" | "invalid" | null } {
  const empty: DateRange = { start: null, end: null };
  const strings = (name: string) =>
    form.getAll(name).filter((v): v is string => typeof v === "string");
  let startText: string | undefined;
  let endText: string | undefined;
  if (typeof names === "string") {
    const values = strings(names);
    if (values.length === 1) {
      const v = values[0]!.trim();
      if (v === "") return { value: empty, problem: null };
      const parts = v.split("/");
      if (parts.length !== 2) return { value: empty, problem: "invalid" };
      [startText, endText] = parts;
    } else if (values.length === 2) [startText, endText] = values;
    else if (values.length === 0) return { value: empty, problem: null };
    else return { value: empty, problem: "invalid" };
  } else {
    startText = strings(names.startName)[0];
    endText = strings(names.endName)[0];
  }
  const start = readEnd(startText, o);
  const end = readEnd(endText, o, start);
  if (start === undefined || end === undefined)
    return { value: empty, problem: "invalid" };
  const value = { start, end };
  return {
    value,
    problem: start && end && end < start ? "end-before-start" : null,
  };
}

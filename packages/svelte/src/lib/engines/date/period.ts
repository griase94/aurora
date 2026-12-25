/**
 * Calendar periods as text: a month (`2026-03`), a quarter (`2026-Q1`) or a
 * year (`2026`). The text goes into an address, sorts by itself within one
 * unit and names no time zone. Gregorian, years 0001 to 9999.
 *
 * Pure and server-safe: which period is the current one is
 * `periodOf(today, unit)`, with a `today` the caller counted in its own zone.
 */
import { daysInMonth, toIso } from "./calendar.js";
import type { PlainDate } from "./instant.js";
import type { ClosedDateRange } from "./ranges.js";

/** How long a period is. */
export type PeriodUnit = "month" | "quarter" | "year";

/** A period taken apart. */
export interface PeriodParts {
  unit: PeriodUnit;
  year: number;
  /** The month 1 to 12, the quarter 1 to 4; 1 for a year. */
  index: number;
}

/** What {@link formatPeriod} can be told. */
export interface PeriodFormatOptions {
  /** `full` (default) names the year too ("March 2026", "Q1 2026"); `short` is for a cell under its year ("Mar", "Q1"). A year reads the same in both. */
  form?: "full" | "short";
  /** The words of a full quarter; default `Q1 2026`. Both parts come formatted in the locale. */
  quarter?: (a: { quarter: string; year: string }) => string;
  /** The words of a short quarter; default `Q1`. */
  quarterShort?: (a: { quarter: string }) => string;
}

const SHAPE = /^(\d{4})(?:-(?:(0[1-9]|1[0-2])|Q([1-4])))?$/;
const PER_YEAR: Record<PeriodUnit, number> = { month: 12, quarter: 4, year: 1 };
const LAST_YEAR = 9999;

/** The parts of `text`, or `null` when it names no period. */
export function parsePeriod(
  text: string | null | undefined,
): PeriodParts | null {
  const m = text ? SHAPE.exec(text) : null;
  if (!m || m[1] === "0000") return null;
  const year = Number(m[1]);
  if (m[2]) return { unit: "month", year, index: Number(m[2]) };
  if (m[3]) return { unit: "quarter", year, index: Number(m[3]) };
  return { unit: "year", year, index: 1 };
}

function partsOf(period: string): PeriodParts {
  const parts = parsePeriod(period);
  if (!parts)
    throw new RangeError(
      `"${period}" is no period: write 2026-03, 2026-Q1 or 2026`,
    );
  return parts;
}

function textOf(unit: PeriodUnit, year: number, index: number): string {
  const y = String(year).padStart(4, "0");
  if (unit === "month") return `${y}-${String(index).padStart(2, "0")}`;
  return unit === "quarter" ? `${y}-Q${index}` : y;
}

/** The period of `unit` that holds an ISO date. */
export function periodOf(date: PlainDate, unit: PeriodUnit): string {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(date);
  const month = Number(m?.[2]);
  if (!m || month < 1 || month > 12)
    throw new RangeError(`"${date}" is no ISO date`);
  const index =
    unit === "month" ? month : unit === "quarter" ? Math.ceil(month / 3) : 1;
  return textOf(unit, Number(m[1]), index);
}

/** The period `by` steps later (negative: earlier); it stops at the first and the last year of the calendar. */
export function shiftPeriod(period: string, by: number): string {
  const { unit, year, index } = partsOf(period);
  const per = PER_YEAR[unit];
  const at = Math.min(
    Math.max(year * per + index - 1 + by, per),
    LAST_YEAR * per + per - 1,
  );
  return textOf(unit, Math.floor(at / per), (at % per) + 1);
}

/** Below 0 when `a` is earlier than `b`, 0 when they are the same, above 0 when it is later. Both of one unit. */
export function comparePeriods(a: string, b: string): number {
  if (partsOf(a).unit !== partsOf(b).unit)
    throw new RangeError(`"${a}" and "${b}" are not of one unit`);
  return a < b ? -1 : a > b ? 1 : 0;
}

/** The first and the last day of a period, both included. */
export function periodRange(period: string): ClosedDateRange {
  const { unit, year, index } = partsOf(period);
  const months = 12 / PER_YEAR[unit];
  const from = (index - 1) * months + 1;
  const to = from + months - 1;
  return {
    start: toIso(year, from, 1),
    end: toIso(year, to, daysInMonth(year, to)),
  };
}

/** The periods of `unit` in a year, in order: twelve months, four quarters or the year itself. */
export function periodsOfYear(year: number, unit: PeriodUnit): string[] {
  return Array.from({ length: PER_YEAR[unit] }, (_, i) =>
    textOf(unit, year, i + 1),
  );
}

const formats = new Map<string, Intl.DateTimeFormat>();

function dateText(
  locale: string,
  options: Intl.DateTimeFormatOptions,
  year: number,
  month: number,
): string {
  const key = `${locale}|${options.month ?? ""}|${options.year ?? ""}`;
  let format = formats.get(key);
  if (!format) {
    // Gregorian in every locale: the text of a period is.
    format = new Intl.DateTimeFormat(locale, {
      ...options,
      calendar: "gregory",
      timeZone: "UTC",
    });
    formats.set(key, format);
  }
  const day = new Date(0);
  // Not Date.UTC, which reads a year below 100 as 19xx.
  day.setUTCFullYear(year, month - 1, 1);
  return format.format(day);
}

/** A period in words: "March 2026", "Q1 2026", "2026", in the locale's own order and figures. */
export function formatPeriod(
  period: string,
  locale: string,
  options: PeriodFormatOptions = {},
): string {
  const { unit, year, index } = partsOf(period);
  const short = options.form === "short";
  if (unit === "month")
    return short
      ? dateText(locale, { month: "short" }, year, index)
      : dateText(locale, { month: "long", year: "numeric" }, year, index);
  const yearText = dateText(locale, { year: "numeric" }, year, 1);
  if (unit === "year") return yearText;
  const quarter = new Intl.NumberFormat(locale).format(index);
  if (short) return options.quarterShort?.({ quarter }) ?? `Q${quarter}`;
  return (
    options.quarter?.({ quarter, year: yearText }) ?? `Q${quarter} ${yearText}`
  );
}

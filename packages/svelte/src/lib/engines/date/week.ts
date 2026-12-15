/**
 * Weeks on ISO dates: where a week starts, which number it has, and the
 * rows of a month grid. The locale's rules come from `weekRulesOf`
 * (`locale.ts`); every function here takes them as an argument, so a grid
 * whose week start the app overrides numbers its rows by the same rules.
 */
import {
  addDays,
  daysBetween,
  isoParts,
  toIso,
  weekdayOf,
} from "./calendar.js";
import type { IsoWeekday, WeekRules } from "./locale.js";
import type { PlainDate } from "./instant.js";

/** The ISO weekday of a date: 1 = Monday … 7 = Sunday. */
export function isoWeekdayOf(d: PlainDate): IsoWeekday {
  return (weekdayOf(d) || 7) as IsoWeekday;
}

/** The first day of the week that holds `d`, weeks starting on `firstDay`. */
export function startOfWeek(d: PlainDate, firstDay: IsoWeekday): PlainDate {
  return addDays(d, -((isoWeekdayOf(d) - firstDay + 7) % 7));
}

/** The first day of week 1 of `year` under `rules`. */
function firstWeekStart(year: number, rules: WeekRules): PlainDate {
  const jan1 = toIso(year, 1, 1);
  const start = startOfWeek(jan1, rules.firstDay);
  const daysInYear = 7 - daysBetween(start, jan1);
  return daysInYear >= rules.minimalDays ? start : addDays(start, 7);
}

/**
 * The week number of `d` and the year it counts in: ISO 8601 with Monday
 * and 4 minimal days (2021-01-03 is week 53 of 2020), US numbering with
 * Sunday and 1 (the week that holds 1 January is week 1).
 */
export function weekNumber(
  d: PlainDate,
  rules: WeekRules,
): { week: number; weekYear: number } {
  const [y] = isoParts(d);
  let weekYear = y;
  let start = firstWeekStart(y, rules);
  if (d < start) {
    weekYear = y - 1;
    start = firstWeekStart(weekYear, rules);
  } else {
    const next = firstWeekStart(y + 1, rules);
    if (d >= next) {
      weekYear = y + 1;
      start = next;
    }
  }
  return { week: Math.floor(daysBetween(start, d) / 7) + 1, weekYear };
}

/**
 * The weeks of a month as rows of seven dates, from the week that holds the
 * 1st to the week that holds the last day (days of the neighbouring months
 * fill the rows). `fixedWeeks` always gives six rows, so a grid never
 * changes height between months.
 */
export function monthWeeks(
  year: number,
  month: number,
  firstDay: IsoWeekday,
  fixedWeeks = false,
): PlainDate[][] {
  const first = toIso(year, month, 1);
  const last = addDays(
    toIso(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1, 1),
    -1,
  );
  const rows: PlainDate[][] = [];
  let day = startOfWeek(first, firstDay);
  while (day <= last || (fixedWeeks && rows.length < 6)) {
    const row: PlainDate[] = [];
    for (let i = 0; i < 7; i++) {
      row.push(day);
      day = addDays(day, 1);
    }
    rows.push(row);
  }
  return rows;
}

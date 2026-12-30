/**
 * The ready periods of a DateRangeField, resolved to two ISO days. The named
 * ones are the date engine's (`rangePresets`), so "last month" is the same
 * days here, in a filter and on the server.
 */
import {
  addDays,
  dayExists,
  isoParts,
} from "../../../engines/date/calendar.js";
import {
  rangePresets,
  type ClosedDateRange,
} from "../../../engines/date/ranges.js";

/** The periods Aurora names itself; their words come from the message pack. */
export type DateRangePresetName =
  | "this-month"
  | "last-month"
  | "this-quarter"
  | "last-quarter"
  | "this-year"
  | "last-year"
  | "last-30-days"
  | "next-30-days";

/** A period of the app's own: "Summer camp", "Season 2026". */
export interface DateRangePresetOption {
  /** The words on the button. */
  label: string;
  /** The first day, ISO, or a function of today (ISO in, ISO out). */
  from: string | ((today: string) => string);
  /** The last day, ISO, or a function of today (ISO in, ISO out). */
  to: string | ((today: string) => string);
  /** Names the period in test ids; default: its place in the list. */
  key?: string;
}

/** One entry of `presets`: a named period or one of the app's own. */
export type DateRangePreset = DateRangePresetName | DateRangePresetOption;

/** A period ready to draw. */
export interface ResolvedDateRangePreset {
  key: string;
  label: string;
  from: string;
  to: string;
}

// None of these reads the week.
const engine =
  (preset: ReturnType<typeof rangePresets.thisMonth>) =>
  (today: string): ClosedDateRange =>
    preset.range(today, { firstDay: 1, minimalDays: 4, weekend: [6, 7] });

const NAMED: Record<DateRangePresetName, (today: string) => ClosedDateRange> = {
  "this-month": engine(rangePresets.thisMonth()),
  "last-month": engine(rangePresets.lastMonth()),
  "this-quarter": engine(rangePresets.thisQuarter()),
  "last-quarter": engine(rangePresets.lastQuarter()),
  "this-year": engine(rangePresets.thisYear()),
  "last-year": engine(rangePresets.lastYear()),
  "last-30-days": engine(rangePresets.lastDays(30)),
  // Today counts, as in the last 30.
  "next-30-days": (today) => ({ start: today, end: addDays(today, 29) }),
};

/** The periods today lies in. They are still running, so a bound shortens them. */
const RUNNING: ReadonlySet<DateRangePresetName> = new Set([
  "this-month",
  "this-quarter",
  "this-year",
]);

/** An ISO day that exists. */
export const isDay = (iso: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso) && dayExists(...isoParts(iso));

/**
 * The periods a pair can offer right now. A running one (this month) stops at
 * `min` and `max`: with no day after today, "this month" is the month so far.
 * Any other that reaches over a bound or `years`, ends before it starts or names
 * no day is left out: a button that only leads to a refusal is no shortcut, and
 * half of "last year" is not last year. A period named twice stands once.
 */
export function resolveRangePresets(
  presets: readonly DateRangePreset[] | undefined,
  at: {
    today: string;
    min?: string;
    max?: string;
    /** Inclusive, as DateField's `years`. */
    years?: readonly [from: number, to: number];
    names: Readonly<Record<DateRangePresetName, string>>;
  },
): ResolvedDateRangePreset[] {
  const out: ResolvedDateRangePreset[] = [];
  presets?.forEach((p, i) => {
    let period: ResolvedDateRangePreset;
    if (typeof p === "string") {
      if (out.some((o) => o.key === p)) return;
      let { start, end } = NAMED[p](at.today);
      if (RUNNING.has(p)) {
        if (at.min && start < at.min) start = at.min;
        if (at.max && end > at.max) end = at.max;
      }
      period = { key: p, label: at.names[p], from: start, to: end };
    } else {
      const day = (d: DateRangePresetOption["from"]) =>
        typeof d === "function" ? d(at.today) : d;
      // Two periods never share a key: the later one adds its place in the list.
      let key = p.key ?? `${i + 1}`;
      while (out.some((o) => o.key === key)) key += `-${i + 1}`;
      period = { key, label: p.label, from: day(p.from), to: day(p.to) };
    }
    const { from, to } = period;
    if (!isDay(from) || !isDay(to) || to < from) return;
    if ((at.min && from < at.min) || (at.max && to > at.max)) return;
    if (
      at.years &&
      (Number(from.slice(0, 4)) < at.years[0] ||
        Number(to.slice(0, 4)) > at.years[1])
    )
      return;
    out.push(period);
  });
  return out;
}

/**
 * A period in words, for a screen reader: "1 to 31 October 2026". `Intl`
 * leaves out what the two days share and joins them with a dash, which is
 * read as nothing; the word takes its place.
 */
export function spokenPeriod(
  from: string,
  to: string,
  o: { locale: string; through: string },
): string {
  const at = (iso: string) => {
    const [y, m, d] = isoParts(iso);
    return new Date(Date.UTC(y, m - 1, d));
  };
  return new Intl.DateTimeFormat(o.locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })
    .formatRange(at(from), at(to))
    .replace(/\s*[–—]\s*/, ` ${o.through} `);
}

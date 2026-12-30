/**
 * The quick picks, once: which days a date field offers, what each is called
 * and where the row stands. The field, the calendar and both date engines read
 * them here, so „today" can never mean two different days on one form.
 */
import { addDays, dayExists, isoParts } from "../../../engines/date/calendar.js";

/** The days Aurora names itself; their words come from the message pack. */
export type DateQuickName = "today" | "yesterday" | "tomorrow";

/** The first names of two picks, kept: `heute` is `today`, `gestern` is `yesterday`. */
export type DateQuickPick = "heute" | "gestern";

/** A pick of the app's own: „In 14 days", „End of the month". */
export interface DateQuickOption {
  /** The word on the button. */
  label: string;
  /** The day it stands for, ISO, or a function of the field's today (ISO in, ISO out). */
  date: string | ((today: string) => string);
  /** Names the pick in test ids; default: its place in the list. */
  key?: string;
}

/** One entry of `quick`: a named day or a pick of the app's own. */
export type DateQuick = DateQuickName | DateQuickPick | DateQuickOption;

/**
 * Where a date field's quick picks stand.
 *
 *  - `auto`: `inside` on a screen from 48rem, `line` on a smaller one.
 *  - `line`: in the row the field keeps under its frame. The picks are what
 *    that row says at rest; the field's own voice takes it while it speaks.
 *    They cost the form no height.
 *  - `inside`: in the field's frame, beside the calendar. The first character
 *    clears them away; leaving the field brings them back.
 *  - `label`: at the end of the label's row, above the field.
 *  - `calendar`: only in the calendar, at its head. The form shows none.
 *
 * `inside` and `label` need room: where the picks do not fit beside the date,
 * its format or the label, they stand in the `line`.
 *
 * Set per use with DateField's `quickAt`, or app-wide with the context's
 * `dateQuickAt` (`provideAurora`, `AuroraRoot`); a prop wins.
 */
export type DateQuickAt = "auto" | "line" | "inside" | "label" | "calendar";

/**
 * The library default, used where neither the prop nor the context names one.
 * @default "auto"
 */
export const DATE_QUICK_AT: DateQuickAt = "auto";

/** A pick ready to draw: its name, its word and the day it stands for. */
export interface ResolvedQuick {
  key: string;
  label: string;
  iso: string;
}

const OFFSET: Record<DateQuickName, number> = { today: 0, yesterday: -1, tomorrow: 1 };
const FIRST_NAMES: Record<DateQuickPick, DateQuickName> = { heute: "today", gestern: "yesterday" };

const nameOf = (q: DateQuickName | DateQuickPick): DateQuickName =>
  q in FIRST_NAMES ? FIRST_NAMES[q as DateQuickPick] : (q as DateQuickName);

/**
 * The ISO date a named pick stands for, counted from `today` (ISO, in the zone
 * the caller counts in: `useAurora().today()` in a component). The day
 * arithmetic is the date engine's, on calendar dates, so no local offset is
 * ever consulted.
 */
export function quickPickIso(key: DateQuickName | DateQuickPick, today: string): string {
  const days = OFFSET[nameOf(key)];
  return days === 0 ? today : addDays(today, days);
}

const isDay = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && dayExists(...isoParts(iso));

/**
 * The picks a field can offer right now. One that lies outside `min`/`max` or
 * `years`, or that names no day, is left out (ISO dates compare as text): a
 * button that only leads to a refusal is not a shortcut. A day named twice
 * stands once.
 */
export function resolveQuicks(
  quick: readonly DateQuick[] | undefined,
  at: {
    today: string;
    min?: string;
    max?: string;
    /** Inclusive, as DateField's `years`. */
    years?: readonly [from: number, to: number];
    label: (key: DateQuickName) => string;
  },
): ResolvedQuick[] {
  const out: ResolvedQuick[] = [];
  quick?.forEach((q, i) => {
    let pick: ResolvedQuick;
    if (typeof q === "string") {
      const key = nameOf(q);
      if (out.some((p) => p.key === key)) return;
      pick = { key, label: at.label(key), iso: quickPickIso(key, at.today) };
    } else {
      const iso = typeof q.date === "function" ? q.date(at.today) : q.date;
      // Two picks never share a key: the later one takes its place in the list.
      let key = q.key ?? `${i + 1}`;
      while (out.some((p) => p.key === key)) key += `-${i + 1}`;
      pick = { key, label: q.label, iso };
    }
    if (!isDay(pick.iso)) return;
    if ((at.min && pick.iso < at.min) || (at.max && pick.iso > at.max)) return;
    const year = Number(pick.iso.slice(0, 4));
    if (at.years && (year < at.years[0] || year > at.years[1])) return;
    out.push(pick);
  });
  return out;
}

/** The test id suffix callers have pinned: the two first picks keep their first names. */
export const quickTestKey = (key: string): string =>
  key === "today" ? "heute" : key === "yesterday" ? "gestern" : key;

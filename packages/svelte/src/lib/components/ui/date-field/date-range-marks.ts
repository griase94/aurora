/**
 * What the two date fields of a period tell their calendars. DateRangeField
 * sets it around each half and DateCalendar reads it, so DateField needs no
 * prop for it: without a pair there is no context and the calendar draws
 * nothing of this.
 */
import { getContext, setContext } from "svelte";

/** The words a marked day gets for a screen reader, after its date. */
export interface DateRangeMarkWords {
  start: string;
  end: string;
  inside: string;
}

export interface DateRangeMarks {
  /** Which end of the period this calendar picks. */
  readonly half: "from" | "to";
  /** The day the other field holds, ISO, or "" while it is empty. */
  readonly other: string;
  readonly words: DateRangeMarkWords;
}

const KEY = Symbol("aurora-date-range-marks");

export function setDateRangeMarks(marks: DateRangeMarks): void {
  setContext(KEY, marks);
}

export function getDateRangeMarks(): DateRangeMarks | undefined {
  return getContext<DateRangeMarks | undefined>(KEY);
}

/** The period when this calendar's end is `day`; null while an end is missing or the order is wrong. */
export function markedPeriod(
  marks: DateRangeMarks | undefined,
  day: string,
): { start: string; end: string } | null {
  if (!marks?.other || !day) return null;
  const [start, end] =
    marks.half === "from" ? [day, marks.other] : [marks.other, day];
  return start <= end ? { start, end } : null;
}

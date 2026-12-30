/**
 * What the two date fields of a period know of each other. DateRangeField sets
 * it around each half; the half's field and its calendar read it, so DateField
 * needs no prop for it: without a pair there is no context and nothing of this
 * happens.
 */
import { getContext, setContext } from "svelte";

/** The words a marked day gets for a screen reader, after its date. */
export interface DateRangeMarkWords {
  start: string;
  end: string;
  inside: string;
}

/** What the pair may ask of one of its fields. */
export interface DateRangeEnd {
  /** Take the text away: the page wrote the pair, and a refused day of the old one is gone. */
  empty(): void;
  /** A ready period took the place of the day the server's word was about. */
  dismissError(): void;
  /** The other day is about to make this one wrong: what the field says next is news. */
  wake(): void;
}

export interface DateRangeMarks {
  /** Which end of the period this calendar picks. */
  readonly half: "from" | "to";
  /** The day the other field holds, ISO, or "" while it is empty. */
  readonly other: string;
  readonly words: DateRangeMarkWords;
  /** Names the calendar: "From" alone says nothing in a dialog's title. */
  readonly calendarName: string;
  /** What is typed here is a day already and may still become another (`12.1` on its way to `12.10.`). */
  typing(growing: boolean): void;
  /** Hands the pair this end's field. */
  hold(end: DateRangeEnd): void;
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

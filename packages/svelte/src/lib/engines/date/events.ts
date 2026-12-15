/**
 * Items on days: which day of a named zone an item belongs to, for agenda
 * lists, audit trails and anything else that heads its rows by day.
 *
 * The accessors are structural (`getStart`, `getEnd`), so the engine knows no
 * item type of any view.
 */
import { addDays, daysBetween } from "./calendar.js";
import {
  fromInstant,
  instantMs,
  type Instant,
  type PlainDate,
} from "./instant.js";

const PLAIN_DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface DayAccessors<T> {
  /** An Instant (a timed item) or a PlainDate (an all-day item). */
  getStart: (item: T) => Instant | PlainDate;
  /**
   * The end: an Instant for a timed item, the last day (inclusive) for an
   * all-day one (none: the start day alone). Given, and `null` for a timed
   * item: the item is still running.
   */
  getEnd?: (item: T) => Instant | PlainDate | null;
}

export interface DayEntry<T> {
  item: T;
  /** A timed item with no end yet: the end accessor gave `null`. */
  running: boolean;
  /** A timed item that ends on a later day than it starts (an overnight shift). */
  nextDay: boolean;
  /** An all-day item shown on a day after its first. */
  continued: boolean;
  /** Which day of an all-day item that spans several days this is. */
  dayOf?: { n: number; total: number };
}

export interface DayGroup<T> {
  day: PlainDate;
  items: Array<DayEntry<T>>;
}

interface Placed<T> {
  entry: DayEntry<T>;
  allDay: boolean;
  start: number;
  length: number;
  index: number;
}

/**
 * The items grouped by day in `timeZone`, days in order, only days with
 * items, clipped to `from`…`to` when given. A timed item is listed once, on
 * the day its start falls on in the zone (a night shift under its first day,
 * with `nextDay`). An all-day item spanning several days is listed on each
 * of them with `dayOf`. Within a day: all-day items first, then by start,
 * then the longer first, then in the order given.
 */
export function groupByDay<T>(
  items: readonly T[],
  accessors: DayAccessors<T>,
  o: { timeZone: string; from?: PlainDate; to?: PlainDate },
): Array<DayGroup<T>> {
  const days = new Map<PlainDate, Array<Placed<T>>>();
  const inWindow = (d: PlainDate) =>
    (o.from === undefined || d >= o.from) && (o.to === undefined || d <= o.to);
  const put = (day: PlainDate, p: Placed<T>) => {
    if (!inWindow(day)) return;
    let list = days.get(day);
    if (!list) days.set(day, (list = []));
    list.push(p);
  };

  items.forEach((item, index) => {
    const start = accessors.getStart(item);
    const end = accessors.getEnd ? accessors.getEnd(item) : undefined;
    const running = accessors.getEnd !== undefined && end == null;
    if (PLAIN_DATE.test(start)) {
      const last =
        typeof end === "string" && PLAIN_DATE.test(end) && end > start
          ? end
          : start;
      const total = daysBetween(start, last) + 1;
      // Only the days inside the window, so a long span costs what it shows.
      const firstN =
        o.from && o.from > start ? daysBetween(start, o.from) + 1 : 1;
      const lastN = o.to && o.to < last ? daysBetween(start, o.to) + 1 : total;
      for (let n = firstN; n <= lastN; n++) {
        put(addDays(start, n - 1), {
          entry: {
            item,
            running: false,
            nextDay: false,
            continued: n > 1,
            ...(total > 1 ? { dayOf: { n, total } } : {}),
          },
          allDay: true,
          start: 0,
          length: total * 1440,
          index,
        });
      }
      return;
    }
    const startMs = instantMs(start);
    const wall = fromInstant(start, o.timeZone);
    let nextDay = false;
    let length = running ? Number.POSITIVE_INFINITY : 0;
    if (typeof end === "string" && end !== "") {
      const endMs = instantMs(end);
      length = endMs - startMs;
      const endWall = fromInstant(end, o.timeZone);
      // Ending at the next midnight is the end of the start day, not the next day.
      nextDay =
        endWall.date > wall.date &&
        !(endWall.time === "00:00" && endWall.date === addDays(wall.date, 1));
    }
    put(wall.date, {
      entry: { item, running, nextDay, continued: false },
      allDay: false,
      start: startMs,
      length,
      index,
    });
  });

  return [...days.keys()].sort().map((day) => ({
    day,
    items: days
      .get(day)!
      .sort(
        (a, b) =>
          Number(b.allDay) - Number(a.allDay) ||
          a.start - b.start ||
          (b.length === a.length ? 0 : b.length > a.length ? 1 : -1) ||
          a.index - b.index,
      )
      .map((p) => p.entry),
  }));
}

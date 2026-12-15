/**
 * Instants: a moment with the offset it was written in
 * (`"2026-10-25T02:30+02:00"`), and the way between a wall time in a named
 * zone and that moment, daylight-saving gaps and overlaps included.
 *
 * Offsets come from `Intl.DateTimeFormat#formatToParts` with `timeZone`, the
 * one stdlib path that knows IANA zones; one formatter per zone, built once.
 * No function here reads the runtime's own zone or clock: the zone and `now`
 * are always arguments, so a server in UTC and a laptop in Los Angeles give
 * the same answers.
 */
import { addDays, toIso } from "./calendar.js";
import { dateOrderOf } from "./order.js";
import { parseDateText, type DatePhrasePack } from "./phrases.js";
import {
  hourCycleOf,
  isValidPlainTime,
  minutesToPlainTime,
  parseTimeText,
  plainTimeToMinutes,
  readTimeText,
  type HourCycle,
  type PlainTime,
  type TimeWords,
} from "./time.js";

/** `"YYYY-MM-DD"`: a calendar day with no zone. */
export type PlainDate = string;

/** `"YYYY-MM-DDTHH:mm[:ss]±hh:mm"` (or `Z`): a moment, with the offset it was written in. */
export type Instant = string;

/**
 * RFC 9557 (Temporal.ZonedDateTime) string: the instant and the zone whose
 * rules produced its offset, `"2026-10-25T02:30+02:00[Europe/Berlin]"`.
 * `new Date()` cannot read the bracket: use {@link instantOf}.
 */
export type ZonedInstant = string;

// ---------------------------------------------------------------------------
// Offsets
// ---------------------------------------------------------------------------

const partFormats = new Map<string, Intl.DateTimeFormat>();

function partFormat(timeZone: string): Intl.DateTimeFormat {
  let f = partFormats.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
      era: "short",
      numberingSystem: "latn",
    });
    partFormats.set(timeZone, f);
  }
  return f;
}

/** The wall clock of `epochMs` in `timeZone`, as a UTC timestamp of the same digits. */
function wallMs(epochMs: number, timeZone: string): number {
  const p: Record<string, string> = {};
  for (const part of partFormat(timeZone).formatToParts(new Date(epochMs)))
    p[part.type] = part.value;
  let year = Number(p.year);
  if (p.era === "BC" || p.era === "B") year = 1 - year;
  const d = new Date(0);
  d.setUTCFullYear(year, Number(p.month) - 1, Number(p.day));
  d.setUTCHours(Number(p.hour) % 24, Number(p.minute), Number(p.second), 0);
  return d.getTime();
}

/**
 * Minutes east of UTC that `timeZone` is at the moment `epochMs`: Berlin in
 * winter 60, New York in summer -240. Rounded to whole minutes: the
 * seconds of historical local mean time (before standard time, e.g.
 * Amsterdam's +00:19:32) are lost, and instants are written to the minute.
 */
export function offsetAt(epochMs: number, timeZone: string): number {
  const whole = epochMs - (((epochMs % 1000) + 1000) % 1000);
  return Math.round((wallMs(whole, timeZone) - whole) / 60_000);
}

// ---------------------------------------------------------------------------
// Reading and writing instants
// ---------------------------------------------------------------------------

const INSTANT =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|z|[+-]\d{2}:\d{2})$/;

const PLAIN_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function daysIn(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function parse(s: string): number | null {
  const m = INSTANT.exec(s);
  if (!m) return null;
  const [y, mo, d, h, mi] = [m[1], m[2], m[3], m[4], m[5]].map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const sec = m[6] ? Number(m[6]) : 0;
  const ms = m[7] ? Math.floor(Number(`0.${m[7]}`) * 1000) : 0;
  if (mo < 1 || mo > 12 || d < 1 || d > daysIn(y, mo)) return null;
  if (h > 23 || mi > 59 || sec > 59) return null;
  let offset = 0;
  const z = m[8]!;
  if (z !== "Z" && z !== "z") {
    const oh = Number(z.slice(1, 3));
    const om = Number(z.slice(4, 6));
    if (oh > 23 || om > 59) return null;
    offset = (z[0] === "-" ? -1 : 1) * (oh * 60 + om);
  }
  const d0 = new Date(0);
  d0.setUTCFullYear(y, mo - 1, d);
  d0.setUTCHours(h, mi, sec, ms);
  return d0.getTime() - offset * 60_000;
}

/** True for an instant string with a valid date, time and offset (`Z` included). */
export function isValidInstant(s: string): boolean {
  return parse(s) !== null;
}

/** The epoch milliseconds of an instant (a zoned string's bracket is ignored). Throws on anything else. */
export function instantMs(i: Instant): number {
  const ms = parse(instantOf(i));
  if (ms === null) throw new RangeError(`Not an instant: ${JSON.stringify(i)}`);
  return ms;
}

function msOf(i: Instant | Date): number {
  if (i instanceof Date) {
    const t = i.getTime();
    if (Number.isNaN(t)) throw new RangeError("Invalid Date");
    return t;
  }
  return instantMs(i);
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function offsetText(minutes: number): string {
  const sign = minutes < 0 ? "-" : "+";
  const a = Math.abs(minutes);
  return `${sign}${pad2(Math.floor(a / 60))}:${pad2(a % 60)}`;
}

/** The wall date and time of a UTC-digits timestamp. */
function wallParts(wall: number): { date: PlainDate; time: PlainTime } {
  const d = new Date(wall);
  const date = toIso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  const s = d.getUTCSeconds();
  const time = `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}${s ? `:${pad2(s)}` : ""}`;
  return { date, time };
}

/** `epochMs` written as an instant with `offset` (minutes east of UTC). */
function write(epochMs: number, offset: number): Instant {
  const { date, time } = wallParts(epochMs + offset * 60_000);
  return `${date}T${time}${offsetText(offset)}`;
}

/** The instant `epochMs` with the offset `timeZone` has at that moment. */
function writeIn(epochMs: number, timeZone: string): Instant {
  return write(epochMs, offsetAt(epochMs, timeZone));
}

/** The wall date, time and offset of an instant in `timeZone`. */
export function fromInstant(
  i: Instant | Date,
  timeZone: string,
): { date: PlainDate; time: PlainTime; offset: number } {
  const ms = msOf(i);
  const offset = offsetAt(ms, timeZone);
  return { ...wallParts(ms + offset * 60_000), offset };
}

/** Whole minutes from `from` to `to` (negative when `to` is earlier); real minutes, a DST night included. */
export function elapsedMinutes(
  from: Instant | Date,
  to: Instant | Date,
): number {
  return Math.trunc((msOf(to) - msOf(from)) / 60_000);
}

/** The moment `now` as an instant with `timeZone`'s offset. */
export function nowInstant(now: Date, timeZone: string): Instant {
  return writeIn(msOf(now), timeZone);
}

// ---------------------------------------------------------------------------
// Wall time → instant
// ---------------------------------------------------------------------------

export type WallResolution =
  | { kind: "exact"; instant: Instant }
  /** The wall time does not exist: the clocks jumped over it. */
  | {
      kind: "gap";
      /**
       * The wall time read with the offset AFTER the jump: an instant before
       * the gap, which the clock shows as the time moved back by the skipped
       * minutes (02:30 in Berlin's spring gap is 01:30+01:00).
       */
      before: Instant;
      /**
       * The wall time read with the offset BEFORE the jump: an instant after
       * the gap, which the clock shows as the time moved on by the skipped
       * minutes (03:30+02:00).
       */
      after: Instant;
      skippedMinutes: number;
      /** The wall time `after` shows. */
      suggestion: PlainTime;
      /**
       * The date `after` shows: the asked date, or a later one when the gap
       * crosses midnight or the zone skipped the whole day (Pacific/Apia,
       * 2011-12-30, suggests the same time on 2011-12-31).
       */
      suggestionDate: PlainDate;
    }
  /** The wall time happens twice: the clocks went back over it. */
  | { kind: "overlap"; earlier: Instant; later: Instant };

const DAY = 86_400_000;

/**
 * Which instant `time` on `date` is in `timeZone`: exactly one, none (a
 * daylight-saving gap, or a whole day a zone skipped) or two (an overlap).
 * Never throws for a valid date and time.
 */
export function resolveWall(
  date: PlainDate,
  time: PlainTime,
  timeZone: string,
): WallResolution {
  const dm = PLAIN_DATE.exec(date);
  if (!dm || !isValidPlainTime(time))
    throw new RangeError(
      `Not a date and a wall time: ${JSON.stringify(date)} ${JSON.stringify(time)}`,
    );
  const m = plainTimeToMinutes(time);
  const sec = time.length > 5 ? Number(time.slice(6, 8)) : 0;
  const d0 = new Date(0);
  d0.setUTCFullYear(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]));
  d0.setUTCHours(Math.floor(m / 60), m % 60, sec, 0);
  const local = d0.getTime();
  const before = offsetAt(local - DAY, timeZone);
  const after = offsetAt(local + DAY, timeZone);
  const found: number[] = [];
  for (const o of before === after ? [before] : [before, after]) {
    const candidate = local - o * 60_000;
    if (offsetAt(candidate, timeZone) === o) found.push(candidate);
  }
  found.sort((a, b) => a - b);
  if (found.length === 1)
    return { kind: "exact", instant: writeIn(found[0]!, timeZone) };
  if (found.length === 2)
    return {
      kind: "overlap",
      earlier: writeIn(found[0]!, timeZone),
      later: writeIn(found[1]!, timeZone),
    };
  // A gap: neither offset gives back this wall time.
  const skipped = after - before;
  const early = local - after * 60_000;
  const late = local - before * 60_000;
  const shown = wallParts(late + offsetAt(late, timeZone) * 60_000);
  return {
    kind: "gap",
    before: writeIn(early, timeZone),
    after: writeIn(late, timeZone),
    skippedMinutes: skipped,
    suggestion: minutesToPlainTime(m + skipped).time,
    suggestionDate: shown.date,
  };
}

/**
 * The instant of a wall time in `timeZone`. In an overlap `pick` chooses
 * (default `earlier`); `reject` gives `null` in an overlap and in a gap.
 *
 * In a gap both `earlier` and `later` give the gap's `after`: the time moved
 * on by the skipped minutes, so a wall time never lands before the jump.
 * Temporal differs here: its `earlier` gives the instant before the gap
 * (this module's `before`). A caller that wants that reads `resolveWall`.
 */
export function toInstant(
  date: PlainDate,
  time: PlainTime,
  timeZone: string,
  pick: "earlier" | "later" | "reject" = "earlier",
): Instant | null {
  const r = resolveWall(date, time, timeZone);
  if (r.kind === "exact") return r.instant;
  if (pick === "reject") return null;
  if (r.kind === "gap") return r.after;
  return pick === "later" ? r.later : r.earlier;
}

/**
 * The first instant of `date` in `timeZone`: its midnight, or the end of the
 * gap when midnight itself was skipped (zones that switch at 00:00).
 */
export function startOfDayIn(date: PlainDate, timeZone: string): Instant {
  const r = resolveWall(date, "00:00", timeZone);
  return r.kind === "exact"
    ? r.instant
    : r.kind === "gap"
      ? r.after
      : r.earlier;
}

// ---------------------------------------------------------------------------
// Transitions and zone names
// ---------------------------------------------------------------------------

export interface ZoneTransition {
  /** The first instant with the new offset, written with it. */
  at: Instant;
  fromOffset: number;
  toOffset: number;
}

const PROBE = 6 * 3_600_000;

/**
 * Every offset change of `timeZone` after `from` and up to `to`, in order.
 * The zone is probed every six hours and each change found is narrowed to
 * the second, so two changes inside one six-hour window that cancel out (or
 * a second change within it) are missed; no real zone changes twice that
 * quickly.
 */
export function transitionsBetween(
  from: Instant | Date,
  to: Instant | Date,
  timeZone: string,
): ZoneTransition[] {
  const end = msOf(to);
  const out: ZoneTransition[] = [];
  let t = msOf(from);
  let offset = offsetAt(t, timeZone);
  while (t < end) {
    const next = Math.min(t + PROBE, end);
    const o = offsetAt(next, timeZone);
    if (o !== offset) {
      // Offsets change on whole seconds: bisect on second boundaries, from
      // the second that holds `t` to the second at or after `next`.
      let lo = Math.floor(t / 1000);
      let hi = Math.ceil(next / 1000);
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (offsetAt(mid * 1000, timeZone) === offset) lo = mid;
        else hi = mid;
      }
      hi *= 1000;
      out.push({ at: write(hi, o), fromOffset: offset, toOffset: o });
      offset = o;
    }
    t = next;
  }
  return out;
}

const zoneNameFormats = new Map<string, Intl.DateTimeFormat>();

/** The short name of `timeZone` at `i` as `locale` writes it: "CET", "CEST", else "GMT+1". */
export function zoneLabel(
  i: Instant | Date,
  timeZone: string,
  locale: string,
): string {
  const key = `${locale}|${timeZone}`;
  let f = zoneNameFormats.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: "short" });
    zoneNameFormats.set(key, f);
  }
  return (
    f.formatToParts(new Date(msOf(i))).find((p) => p.type === "timeZoneName")
      ?.value ?? timeZone
  );
}

// ---------------------------------------------------------------------------
// RFC 9557
// ---------------------------------------------------------------------------

/** The instant written with `timeZone`'s offset and the zone in brackets. */
export function toZoned(i: Instant | Date, timeZone: string): ZonedInstant {
  return `${writeIn(msOf(i), timeZone)}[${timeZone}]`;
}

const ANNOTATIONS = /(\[[^\]]*\])+$/;

/** The instant of a zoned string (the bracket annotations removed); a plain instant comes back as it is. */
export function instantOf(z: ZonedInstant | Instant): Instant {
  return z.replace(ANNOTATIONS, "");
}

/** The zone named in a zoned string, or `null` when it names none. */
export function zoneOf(z: ZonedInstant): string | null {
  const tail = ANNOTATIONS.exec(z)?.[0];
  if (!tail) return null;
  for (const m of tail.matchAll(/\[!?([^\]=]+)\]/g)) return m[1]!;
  return null;
}

/**
 * A stored zoned value read again under the zone's current rules: the same
 * wall time and zone, the offset those rules give now (which may be a gap or
 * an overlap). A value without a zone is exactly its instant.
 */
export function reresolve(z: ZonedInstant): WallResolution {
  const zone = zoneOf(z);
  const plain = instantOf(z);
  const m = INSTANT.exec(plain);
  if (!m) throw new RangeError(`Not a zoned instant: ${JSON.stringify(z)}`);
  if (!zone) return { kind: "exact", instant: plain };
  const time = `${m[4]}:${m[5]}${m[6] && m[6] !== "00" ? `:${m[6]}` : ""}`;
  return resolveWall(`${m[1]}-${m[2]}-${m[3]}`, time, zone);
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

export interface InstantFormatOptions {
  locale: string;
  timeZone: string;
  hourCycle: HourCycle;
  /** Default `medium`; `null` leaves the date out. */
  dateStyle?: "full" | "long" | "medium" | "short" | null;
  /** Default `short`; `null` leaves the time out. Ignored for a PlainDate. */
  timeStyle?: "short" | "medium" | null;
  /**
   * The zone's short name after the time: `auto` (default) when `timeZone`
   * differs from `contextZone`, `always`, or `never`.
   */
  withZone?: "auto" | "always" | "never";
  /** The zone the reader expects (the app's), for `withZone: "auto"`. */
  contextZone?: string;
}

const dateTimeFormats = new Map<string, Intl.DateTimeFormat>();

function dateTimeFormat(
  locale: string,
  timeZone: string,
  hourCycle: HourCycle,
  dateStyle: InstantFormatOptions["dateStyle"],
  timeStyle: InstantFormatOptions["timeStyle"],
): Intl.DateTimeFormat {
  const key = `${locale}|${timeZone}|${hourCycle}|${dateStyle}|${timeStyle}`;
  let f = dateTimeFormats.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, {
      timeZone,
      ...(dateStyle ? { dateStyle } : {}),
      ...(timeStyle
        ? { timeStyle, hourCycle: hourCycle === 12 ? "h12" : "h23" }
        : {}),
    });
    dateTimeFormats.set(key, f);
  }
  return f;
}

function isPlainDate(v: Instant | Date | PlainDate): v is PlainDate {
  return typeof v === "string" && PLAIN_DATE.test(v);
}

function plainDateMs(d: PlainDate): number {
  const [y, m, day] = d.split("-").map(Number) as [number, number, number];
  const d0 = new Date(0);
  d0.setUTCFullYear(y, m - 1, day);
  return d0.getTime();
}

function showZone(o: InstantFormatOptions): boolean {
  const w = o.withZone ?? "auto";
  if (w === "always") return true;
  if (w === "never") return false;
  return o.contextZone !== undefined && o.contextZone !== o.timeZone;
}

/**
 * A moment as plain text in the reader's zone and hour cycle, for tables,
 * audit trails and exports: "Nov 3, 2026, 14:00". Takes an Instant or the
 * equal `Date` (the same text either way); a PlainDate formats the date only.
 */
export function formatInstant(
  i: Instant | Date | PlainDate,
  o: InstantFormatOptions,
): string {
  return formatInstantToParts(i, o)
    .map((p) => p.value)
    .join("");
}

/** {@link formatInstant} as Intl parts; the zone name, when shown, is a `timeZoneName` part. */
export function formatInstantToParts(
  i: Instant | Date | PlainDate,
  o: InstantFormatOptions,
): Intl.DateTimeFormatPart[] {
  if (isPlainDate(i)) {
    return dateTimeFormat(
      o.locale,
      "UTC",
      o.hourCycle,
      o.dateStyle === null ? "medium" : (o.dateStyle ?? "medium"),
      null,
    ).formatToParts(new Date(plainDateMs(i)));
  }
  const dateStyle = o.dateStyle === undefined ? "medium" : o.dateStyle;
  const timeStyle = o.timeStyle === undefined ? "short" : o.timeStyle;
  const ms = msOf(i);
  const parts = dateTimeFormat(
    o.locale,
    o.timeZone,
    o.hourCycle,
    dateStyle ?? (timeStyle ? null : "medium"),
    timeStyle,
  ).formatToParts(new Date(ms));
  if (showZone(o) && timeStyle)
    parts.push(
      { type: "literal", value: " " },
      {
        type: "timeZoneName",
        value: zoneLabel(new Date(ms), o.timeZone, o.locale),
      },
    );
  return parts;
}

const signFormats = new Map<string, Intl.NumberFormat>();

function signed(n: number, locale: string): string {
  let f = signFormats.get(locale);
  if (!f) {
    f = new Intl.NumberFormat(locale, { signDisplay: "always" });
    signFormats.set(locale, f);
  }
  return f.format(n);
}

/**
 * A span as text through `formatRange`: "22:00 – 06:00 +1" (the times, and
 * the days the end lies after the start), or with `dayShift: "date"` (the
 * default when a `dateStyle` is given) both dates and times,
 * "Nov 3, 2026, 22:00 – Nov 4, 2026, 06:00". A span within one day with a
 * date style writes the date once.
 */
export function formatTimeRange(
  start: Instant | Date,
  end: Instant | Date,
  o: InstantFormatOptions & { dayShift?: "suffix" | "date" },
): string {
  const a = msOf(start);
  const b = msOf(end);
  const timeStyle = o.timeStyle ?? "short";
  const dayShift = o.dayShift ?? (o.dateStyle ? "date" : "suffix");
  const zone = showZone(o)
    ? ` ${zoneLabel(new Date(b), o.timeZone, o.locale)}`
    : "";
  const wa = fromInstant(new Date(a), o.timeZone);
  const wb = fromInstant(new Date(b), o.timeZone);
  if (dayShift === "date") {
    const f = dateTimeFormat(
      o.locale,
      o.timeZone,
      o.hourCycle,
      o.dateStyle ?? "medium",
      timeStyle,
    );
    return f.formatRange(new Date(a), new Date(b)) + zone;
  }
  // Both wall times on one neutral day, formatted in UTC, so formatRange
  // writes only the times; the days crossed follow as a signed number.
  const at = (w: { time: PlainTime }) => {
    const m = plainTimeToMinutes(w.time);
    return new Date(Date.UTC(2000, 0, 1, Math.floor(m / 60), m % 60));
  };
  const f = dateTimeFormat(o.locale, "UTC", o.hourCycle, null, timeStyle);
  const days = Math.round((plainDateMs(wb.date) - plainDateMs(wa.date)) / DAY);
  const from = at(wa);
  const to = at(wb);
  let text: string;
  if (from.getTime() === to.getTime() && days !== 0) {
    // Equal wall times a day or more apart: formatRange would collapse them
    // into one time. Take the locale's range shape from a one-minute span and
    // put the end's own text in its end part.
    const shape = f.formatRangeToParts(from, new Date(from.getTime() + 60_000));
    const endText = f.format(to);
    let endDone = false;
    text = shape
      .map((p) => {
        if (p.source !== "endRange") return p.value;
        if (endDone) return "";
        endDone = true;
        return endText;
      })
      .join("");
  } else text = f.formatRange(from, to);
  return days === 0 ? text + zone : `${text}${zone} ${signed(days, o.locale)}`;
}

// ---------------------------------------------------------------------------
// The server's reading of posted forms
// ---------------------------------------------------------------------------

const NO_WORDS: TimeWords = {
  noon: [],
  midnight: [],
  am: [],
  pm: [],
  hourSuffix: [],
};

export interface FormReadOptions {
  timeZone: string;
  locale: string;
  /** Today in `timeZone`: relative date words ("yesterday") count from it. */
  today: PlainDate;
  /** Default: the locale's (`hourCycleOf`). */
  hourCycle?: HourCycle;
  /** The time words of the field's language; Intl's day periods are always read. */
  words?: TimeWords;
  /** The date phrase pack (default English), or `false` for digits only. */
  phrases?: DatePhrasePack | false;
}

function texts(form: FormData, name: string): string[] {
  return form.getAll(name).filter((v): v is string => typeof v === "string");
}

function readDate(text: string, o: FormReadOptions): PlainDate | null {
  const t = text.trim();
  if (PLAIN_DATE.test(t)) return t;
  const r = parseDateText(t, {
    today: o.today,
    order: dateOrderOf(o.locale),
    ...(o.phrases !== undefined ? { phrases: o.phrases } : {}),
  });
  return r.ok ? r.iso : null;
}

function timeOptions(o: FormReadOptions) {
  return {
    locale: o.locale,
    hourCycle: o.hourCycle ?? hourCycleOf(o.locale),
    words: o.words ?? NO_WORDS,
  };
}

/** A posted value that is an instant (a zoned string's bracket dropped), else `null`. */
function readInstant(text: string): Instant | null {
  const t = instantOf(text.trim());
  return isValidInstant(t) ? t : null;
}

/**
 * The server's reading of a date-and-time field posted under `name`: one
 * value is an instant (what the field's hidden input posts); two values are
 * the date text and the time text the visible inputs post without
 * JavaScript, read in `timeZone`. A wall time in a gap comes back moved on
 * by the skipped minutes (`gap-shifted`), one in an overlap as `pick` says
 * (default `earlier`); with `pick: "reject"` both are `invalid`.
 */
export function readDateTimeForm(
  form: FormData,
  name: string,
  o: FormReadOptions & { pick?: "earlier" | "later" | "reject" },
): {
  value: Instant | null;
  resolution:
    | "exact"
    | "gap-shifted"
    | "earlier"
    | "later"
    | "invalid"
    | "empty";
} {
  const values = texts(form, name);
  if (values.every((v) => v.trim() === ""))
    return { value: null, resolution: "empty" };
  if (values.length === 1) {
    const i = readInstant(values[0]!);
    return i
      ? { value: i, resolution: "exact" }
      : { value: null, resolution: "invalid" };
  }
  if (values.length !== 2) return { value: null, resolution: "invalid" };
  const date = readDate(values[0]!, o);
  const time = parseTimeText(values[1]!, timeOptions(o));
  if (!date || !time) return { value: null, resolution: "invalid" };
  const r = resolveWall(date, time, o.timeZone);
  const pick = o.pick ?? "earlier";
  if (r.kind === "exact") return { value: r.instant, resolution: "exact" };
  if (pick === "reject") return { value: null, resolution: "invalid" };
  if (r.kind === "gap") return { value: r.after, resolution: "gap-shifted" };
  return pick === "later"
    ? { value: r.later, resolution: "later" }
    : { value: r.earlier, resolution: "earlier" };
}

export type TimeRangeProblem =
  | "gap"
  | "end-not-after-start"
  | "too-long"
  | "invalid";

/**
 * The server's reading of a time-range field. Under one `name`: one value is
 * an interval `start/end` of instants (an open end is `..`); two values are
 * the start and end time texts on `day`; three are a date text, then the
 * start and end texts. With `{ startName, endName }`: each end an instant,
 * or a time text on `day`. An end time reads as the next occurrence after
 * the start (a night shift ends the next day; `24:00` is the next midnight),
 * up to `maxDuration` minutes (default 24 h). A start or end in a
 * daylight-saving gap is moved on and reported as `gap`.
 */
export function readTimeRangeForm(
  form: FormData,
  names: string | { startName: string; endName: string },
  o: FormReadOptions & { day?: PlainDate; maxDuration?: number },
): {
  value: { start: Instant | null; end: Instant | null };
  problem: TimeRangeProblem | null;
} {
  const empty = { start: null, end: null };
  const invalid = { value: empty, problem: "invalid" as const };
  let startText: string;
  let endText: string;
  let day = o.day;
  if (typeof names === "string") {
    const values = texts(form, names);
    if (values.every((v) => v.trim() === ""))
      return { value: empty, problem: null };
    if (values.length === 1) {
      const parts = values[0]!.trim().split("/");
      if (parts.length !== 2) return invalid;
      const read = (p: string): Instant | null | undefined =>
        p === "" || p === ".." ? null : (readInstant(p) ?? undefined);
      const start = read(parts[0]!);
      const end = read(parts[1]!);
      if (start === undefined || end === undefined) return invalid;
      return check({ start, end }, null, o);
    }
    if (values.length === 2) [startText, endText] = values as [string, string];
    else if (values.length === 3) {
      const d = readDate(values[0]!, o);
      if (!d) return invalid;
      day = d;
      [, startText, endText] = values as [string, string, string];
    } else return invalid;
  } else {
    startText = texts(form, names.startName)[0] ?? "";
    endText = texts(form, names.endName)[0] ?? "";
    const s = readInstant(startText);
    const e = readInstant(endText);
    if ((s || startText.trim() === "") && (e || endText.trim() === ""))
      return check({ start: s, end: e }, null, o);
  }
  if (!day) return invalid;
  const topt = timeOptions(o);
  const startTime = parseTimeText(startText, topt);
  if (!startTime) return invalid;
  let endRead = readTimeText(endText, {
    ...topt,
    relativeTo: startTime,
    allowEndOfDay: true,
  });
  if (endRead.kind === "partial")
    endRead = readTimeText(endText.trim() + endRead.ghost, {
      ...topt,
      relativeTo: startTime,
      allowEndOfDay: true,
    });
  if (endRead.kind !== "time") return invalid;
  const endDay = endRead.nextDay ? addDays(day, 1) : day;
  const rs = resolveWall(day, startTime, o.timeZone);
  const re = resolveWall(endDay, endRead.value, o.timeZone);
  const pickOf = (r: WallResolution) =>
    r.kind === "exact" ? r.instant : r.kind === "gap" ? r.after : r.earlier;
  const gap = rs.kind === "gap" || re.kind === "gap";
  return check({ start: pickOf(rs), end: pickOf(re) }, gap ? "gap" : null, o);
}

function check(
  value: { start: Instant | null; end: Instant | null },
  problem: TimeRangeProblem | null,
  o: { maxDuration?: number },
): {
  value: { start: Instant | null; end: Instant | null };
  problem: TimeRangeProblem | null;
} {
  if (problem || !value.start || !value.end) return { value, problem };
  const minutes = elapsedMinutes(value.start, value.end);
  if (minutes <= 0) return { value, problem: "end-not-after-start" };
  if (minutes > (o.maxDuration ?? 1440)) return { value, problem: "too-long" };
  return { value, problem: null };
}

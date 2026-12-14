/**
 * Wall times: a time of day with no date and no zone (`"09:30"`), the
 * locale's hour cycle and day-period words, and the grammar a time field
 * reads ("930", "9pm", "오후 9", "noon").
 *
 * Pure and server-safe. Intl is the only source of locale facts, so a new
 * locale needs no table here; the words a grammar accepts beyond Intl's own
 * (noon, midnight, short forms) come in as a parameter, never as built-in
 * English.
 */

/** `"HH:mm"` or `"HH:mm:ss"`, 00:00 to 23:59(:59). A wall time: no date, no zone. */
export type PlainTime = string;

/** 12: the day in two halves with day-period words; 24: 00 to 23. */
export type HourCycle = 12 | 24;

type LocaleWithHourCycles = Intl.Locale & {
  getHourCycles?: () => string[];
  hourCycles?: string[];
};

const hourCycles = new Map<string, HourCycle>();

/**
 * The hour cycle `locale` writes times in: en-US 12, de-DE 24, ko-KR 12,
 * ja-JP 24. Read from `Intl.Locale#getHourCycles`, else the older
 * `hourCycles` accessor, else what `Intl.DateTimeFormat` resolves for a
 * numeric hour. h11 and h12 are both 12. An invalid locale is 24.
 */
export function hourCycleOf(locale: string): HourCycle {
  const known = hourCycles.get(locale);
  if (known) return known;
  const cycle = readHourCycle(locale);
  hourCycles.set(locale, cycle);
  return cycle;
}

function readHourCycle(locale: string): HourCycle {
  let l: LocaleWithHourCycles;
  try {
    l = new Intl.Locale(locale) as LocaleWithHourCycles;
  } catch {
    return 24;
  }
  const named =
    l.getHourCycles?.()?.[0] ??
    l.hourCycles?.[0] ??
    new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions()
      .hourCycle;
  return named === "h11" || named === "h12" ? 12 : 24;
}

const dayPeriods = new Map<string, { am: string; pm: string }>();

/**
 * The locale's own words for the two halves of the day, as Intl writes them
 * next to a 12-hour time: en "AM"/"PM", ko "오전"/"오후", ja "午前"/"午後",
 * ar "ص"/"م". Read at 09:00 and 21:00; cached per locale.
 */
export function dayPeriodsOf(locale: string): { am: string; pm: string } {
  const known = dayPeriods.get(locale);
  if (known) return known;
  let read = { am: "AM", pm: "PM" };
  try {
    const f = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      hourCycle: "h12",
      timeZone: "UTC",
    });
    const at = (h: number) =>
      f
        .formatToParts(new Date(Date.UTC(2000, 0, 1, h)))
        .find((p) => p.type === "dayPeriod")?.value;
    const am = at(9);
    const pm = at(21);
    if (am && pm) read = { am, pm };
  } catch {
    // An invalid locale keeps the Latin pair.
  }
  const frozen = Object.freeze(read);
  dayPeriods.set(locale, frozen);
  return frozen;
}

const PLAIN_TIME = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

/** True for `"HH:mm"` and `"HH:mm:ss"` within one day (`"24:00"` is not a wall time). */
export function isValidPlainTime(s: string): boolean {
  return PLAIN_TIME.test(s);
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Minutes since midnight; seconds are dropped. */
export function plainTimeToMinutes(t: PlainTime): number {
  const m = PLAIN_TIME.exec(t);
  if (!m) throw new RangeError(`Not a wall time: ${JSON.stringify(t)}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

function secondsOf(t: PlainTime): number {
  const m = PLAIN_TIME.exec(t);
  return m?.[3] ? Number(m[3]) : 0;
}

/**
 * Minutes since midnight → a wall time, wrapped into one day, and how many
 * days the wrap crossed: 1500 is 01:00 with `dayShift` 1, -60 is 23:00 with -1.
 */
export function minutesToPlainTime(m: number): {
  time: PlainTime;
  dayShift: number;
} {
  const whole = Math.floor(m);
  const dayShift = Math.floor(whole / 1440);
  const rest = whole - dayShift * 1440;
  return {
    time: `${pad2(Math.floor(rest / 60))}:${pad2(rest % 60)}`,
    dayShift,
  };
}

export interface PlainTimeFormatOptions {
  locale: string;
  hourCycle: HourCycle;
  granularity?: "minute" | "second";
  /** `"locale"` (default): the locale's digits; `"latn"`: ASCII digits always. */
  numbering?: "latn" | "locale";
}

const timeFormats = new Map<string, Intl.DateTimeFormat>();

function timeFormat(o: PlainTimeFormatOptions): Intl.DateTimeFormat {
  const second = o.granularity === "second";
  const latn = o.numbering === "latn";
  const key = `${o.locale}|${o.hourCycle}|${second ? "s" : "m"}|${latn ? "latn" : ""}`;
  let f = timeFormats.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(o.locale, {
      hour: o.hourCycle === 24 ? "2-digit" : "numeric",
      minute: "2-digit",
      ...(second ? { second: "2-digit" as const } : {}),
      hourCycle: o.hourCycle === 24 ? "h23" : "h12",
      timeZone: "UTC",
      ...(latn ? { numberingSystem: "latn" } : {}),
    });
    timeFormats.set(key, f);
  }
  return f;
}

/** A wall time as the locale writes it in the given hour cycle: "21:30", "9:30 PM", "오후 9:30". */
export function formatPlainTime(
  t: PlainTime,
  o: PlainTimeFormatOptions,
): string {
  const m = plainTimeToMinutes(t);
  return timeFormat(o).format(
    new Date(Date.UTC(2000, 0, 1, Math.floor(m / 60), m % 60, secondsOf(t))),
  );
}

/** `t` moved by `deltaMinutes`, wrapped into the day, with the days crossed. */
export function stepPlainTime(
  t: PlainTime,
  deltaMinutes: number,
): { time: PlainTime; dayShift: number } {
  return minutesToPlainTime(plainTimeToMinutes(t) + deltaMinutes);
}

/**
 * The two step marks either side of `t`, steps counted from midnight
 * (`"09:07"` at 15 → 09:00 and 09:15); `null` when `t` is on a step already.
 * The upper mark of the day's last step wraps to 00:00.
 */
export function snapToStep(
  t: PlainTime,
  step: number,
): { lower: PlainTime; upper: PlainTime } | null {
  const m = plainTimeToMinutes(t);
  if (step <= 0 || (m % step === 0 && secondsOf(t) === 0)) return null;
  const lower = Math.floor(m / step) * step;
  return {
    lower: minutesToPlainTime(lower).time,
    upper: minutesToPlainTime(lower + step).time,
  };
}

/**
 * When `t` next happens after `after`: later the same day, or the next day
 * when it is not later (an equal time is a whole day on).
 */
export function nextOccurrence(
  t: PlainTime,
  after: PlainTime,
): { time: PlainTime; nextDay: boolean } {
  return {
    time: t,
    nextDay: plainTimeToMinutes(t) <= plainTimeToMinutes(after),
  };
}

// ---------------------------------------------------------------------------
// Digits
// ---------------------------------------------------------------------------

/**
 * Digits a keyboard may produce in another script, as ASCII: Arabic-Indic
 * (٠–٩), extended Arabic-Indic (۰–۹) and full-width (０–９), and the
 * Arabic decimal separator as a comma. What a field stores is always ASCII.
 */
export function toAsciiDigits(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, ",")
    .replace(/٬/g, "");
}

// ---------------------------------------------------------------------------
// The grammar
// ---------------------------------------------------------------------------

/**
 * Words the grammar accepts beyond Intl's. The locale's own day periods
 * (`dayPeriodsOf`) and `a`/`am`/`p`/`pm` are always accepted; these add the
 * short forms and words of a language ("Mittag", "nachm.", "Uhr").
 */
export interface TimeWords {
  noon: string[];
  midnight: string[];
  am: string[];
  pm: string[];
  /** Words after an hour: "Uhr", "h", "時", "시". */
  hourSuffix: string[];
}

export interface TimeTextOptions {
  /** For `dayPeriodsOf`. */
  locale: string;
  hourCycle: HourCycle;
  words: TimeWords;
  /** Minutes between allowed times, counted from midnight. */
  step?: number;
  granularity?: "minute" | "second";
  /** A start time: the period and the day of the reading follow it (an end after a start). */
  relativeTo?: PlainTime | null;
  /** `"24:00"` reads as 00:00 of the next day (end fields). */
  allowEndOfDay?: boolean;
  min?: PlainTime;
  max?: PlainTime;
}

export type TimeTextRead =
  | { kind: "empty" }
  /** Readable once completed: `ghost` is the completion ("9" → ":00"); `progress` 0–1. */
  | { kind: "partial"; ghost: string; progress: number }
  | { kind: "time"; value: PlainTime; nextDay: boolean; display: string }
  | {
      kind: "problem";
      reason: "impossible" | "step" | "min" | "max" | "unknown";
      suggestions: PlainTime[];
    };

const BUILT_IN_AM = ["a", "am"];
const BUILT_IN_PM = ["p", "pm"];
const BUILT_IN_HOUR_MARKS = ["h", "時", "시"];
const BUILT_IN_MINUTE_MARKS = ["min", "分", "분"];

function fold(word: string): string {
  return word.toLowerCase().replace(/[.\s]/g, "");
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

interface Vocabulary {
  am: Set<string>;
  pm: Set<string>;
  hourMarks: Set<string>;
  minuteMarks: Set<string>;
  noon: Set<string>;
  midnight: Set<string>;
  separator: RegExp;
}

const vocabularies = new Map<string, Vocabulary>();

/** The words of a locale and a pack, built once per pair (a field reads on every keystroke). */
function vocabulary(o: TimeTextOptions): Vocabulary {
  const key = `${o.locale}\u0000${JSON.stringify(o.words)}`;
  let v = vocabularies.get(key);
  if (!v) {
    // A bound, so a caller that builds new words each time cannot grow it without end.
    if (vocabularies.size >= 64) vocabularies.clear();
    v = buildVocabulary(o);
    vocabularies.set(key, v);
  }
  return v;
}

function buildVocabulary(o: TimeTextOptions): Vocabulary {
  const periods = dayPeriodsOf(o.locale);
  const set = (...lists: string[][]) =>
    new Set(lists.flat().map(fold).filter(Boolean));
  const hourMarks = set(BUILT_IN_HOUR_MARKS, o.words.hourSuffix);
  const marks = [...hourMarks]
    .sort((a, b) => b.length - a.length)
    .map(escapeRe)
    .join("|");
  return {
    am: set(BUILT_IN_AM, [periods.am], o.words.am),
    pm: set(BUILT_IN_PM, [periods.pm], o.words.pm),
    hourMarks,
    minuteMarks: set(BUILT_IN_MINUTE_MARKS),
    noon: set(o.words.noon),
    midnight: set(o.words.midnight),
    separator: new RegExp(
      `^(\\d{1,2})(?:\\s*(?:[:.,]|${marks})\\s*|\\s+)`,
      "u",
    ),
  };
}

type Period = "am" | "pm" | null;

/** The words before and after the digits: a day period, an hour mark, a minute mark. */
function stripWords(
  text: string,
  v: Vocabulary,
): { core: string; period: Period; hourMark: boolean } | null {
  let core = text;
  let period: Period = null;
  let hourMark = false;
  const classify = (word: string): boolean => {
    const f = fold(word);
    if (!f) return true;
    if (v.am.has(f) && period === null) {
      period = "am";
      return true;
    }
    if (v.pm.has(f) && period === null) {
      period = "pm";
      return true;
    }
    if (v.hourMarks.has(f)) {
      hourMark = true;
      return true;
    }
    return v.minuteMarks.has(f);
  };
  for (let i = 0; i < 3; i++) {
    const lead = /^([\p{L}.']+)\s*/u.exec(core);
    if (lead) {
      if (!classify(lead[1]!)) return null;
      core = core.slice(lead[0].length);
      continue;
    }
    const tail = /\s*([\p{L}.']+)$/u.exec(core);
    if (tail) {
      if (!classify(tail[1]!)) return null;
      core = core.slice(0, core.length - tail[0].length);
      continue;
    }
    break;
  }
  return { core: core.trim(), period, hourMark };
}

interface Groups {
  hour: string;
  minute: string | null;
  second: string | null;
}

function splitGroups(core: string, v: Vocabulary): Groups | null {
  if (/^\d+$/.test(core)) {
    // "93" is no hour but the start of "930": 9:3_ (a second digit above 5
    // could start no minute, so "97" stays impossible, as "25" does).
    if (core.length === 2 && core[0]! >= "3" && core[1]! <= "5")
      return { hour: core[0]!, minute: core[1]!, second: null };
    if (core.length <= 2) return { hour: core, minute: null, second: null };
    if (core.length === 3) {
      // "930" reads 9:30; "093", a start of "0930", reads 09:3_.
      return core[0] === "0"
        ? { hour: core.slice(0, 2), minute: core.slice(2), second: null }
        : { hour: core.slice(0, 1), minute: core.slice(1), second: null };
    }
    if (core.length === 4)
      return { hour: core.slice(0, 2), minute: core.slice(2), second: null };
    if (core.length === 5)
      return {
        hour: core.slice(0, 1),
        minute: core.slice(1, 3),
        second: core.slice(3),
      };
    if (core.length === 6)
      return {
        hour: core.slice(0, 2),
        minute: core.slice(2, 4),
        second: core.slice(4),
      };
    return null;
  }
  const head = v.separator.exec(core);
  if (!head) return null;
  const rest = core.slice(head[0].length);
  const m = /^(\d{0,2})(?:\s*[:.,]\s*(\d{0,2}))?$/.exec(rest);
  if (!m) return null;
  return {
    hour: head[1]!,
    minute: m[1]!,
    second: m[2] ?? null,
  };
}

function problem(
  reason: "impossible" | "step" | "min" | "max" | "unknown",
  suggestions: PlainTime[] = [],
): TimeTextRead {
  return { kind: "problem", reason, suggestions };
}

/** The hour on the 24-hour clock that a typed hour and period mean. */
function hour24(
  hour: number,
  minute: number,
  period: Period,
  o: TimeTextOptions,
): number | null {
  if (period !== null) {
    if (hour > 12) return period === "pm" ? hour : null;
    if (hour === 0) return period === "am" ? 0 : null;
    return period === "am" ? hour % 12 : (hour % 12) + 12;
  }
  if (o.hourCycle === 24 || hour === 0 || hour > 12) return hour;
  // 12-hour clock, no period: AM (12 is noon), unless the start time makes
  // the PM reading the sooner occurrence after it.
  const am = hour % 12;
  const pm = am + 12;
  const plain = hour === 12 ? 12 : am;
  if (!o.relativeTo || !isValidPlainTime(o.relativeTo)) return plain;
  const start = plainTimeToMinutes(o.relativeTo);
  const wait = (h: number) => {
    const d = h * 60 + minute - start;
    return d <= 0 ? d + 1440 : d;
  };
  return wait(pm) < wait(am) ? pm : am;
}

/**
 * Read whatever was typed into a time field. Accepts `9`, `930`, `0930`,
 * `9:30`, `9.30`, `9,30`, `9h30`, `9 30`, `2130`, `9p`, `9 p.m.`, the
 * locale's day periods on either side (`오후 9`, `午後9時`), the words of
 * `words` (noon, midnight), and digits in other scripts. `24:00` only with
 * `allowEndOfDay`. Off-step times are a problem with the two step marks
 * around them, never snapped in silence.
 */
export function readTimeText(text: string, o: TimeTextOptions): TimeTextRead {
  const raw = toAsciiDigits(text).trim().toLowerCase();
  if (raw === "") return { kind: "empty" };
  const v = vocabulary(o);
  const whole = fold(raw);
  if (v.noon.has(whole)) return finish(12 * 60, 0, false, o);
  if (v.midnight.has(whole)) return finish(0, 0, false, o);

  const words = stripWords(raw, v);
  if (!words || words.core === "") return problem("unknown");
  const g = splitGroups(words.core, v);
  if (!g) return problem("unknown");
  const seconds = o.granularity === "second";
  const hour = Number(g.hour);

  // Still being typed: complete it with a ghost.
  const minuteDigits = g.minute ?? "";
  if (g.second !== null && !seconds) return problem("unknown");
  if (hour > 24) return problem("impossible");
  if (minuteDigits.length === 1 && Number(minuteDigits) > 5)
    return problem("impossible");
  if (minuteDigits.length === 2 && Number(minuteDigits) > 59)
    return problem("impossible");
  if (g.second !== null) {
    if (g.second.length === 1 && Number(g.second) > 5)
      return problem("impossible");
    if (g.second.length === 2 && Number(g.second) > 59)
      return problem("impossible");
  }
  // An hour alone, or minutes not yet two digits, with no word that closes
  // the reading ("9pm", "9h" are complete).
  if (
    words.period === null &&
    !words.hourMark &&
    (g.minute === null || minuteDigits.length < 2)
  ) {
    const ghost =
      g.minute === null ? ":00" : minuteDigits.length === 0 ? "00" : "0";
    return {
      kind: "partial",
      ghost,
      progress: (2 + minuteDigits.length) / 4,
    };
  }
  if (g.second !== null && g.second.length < 2) {
    return {
      kind: "partial",
      ghost: g.second.length === 0 ? "00" : "0",
      progress: (4 + g.second.length) / 6,
    };
  }

  const minute =
    minuteDigits.length === 0 ? 0 : Number(minuteDigits.padEnd(2, "0"));
  const second = g.second ? Number(g.second) : 0;
  if (hour === 24) {
    if (minute === 0 && second === 0 && words.period === null) {
      if (o.allowEndOfDay) return finish(0, 0, true, o, true);
      return problem("impossible", ["00:00"]);
    }
    return problem("impossible");
  }
  const h = hour24(hour, minute, words.period, o);
  if (h === null) return problem("impossible");
  return finish(h * 60 + minute, second, false, o);
}

function finish(
  minutes: number,
  second: number,
  endOfDay: boolean,
  o: TimeTextOptions,
  showAs24 = false,
): TimeTextRead {
  const base = minutesToPlainTime(minutes).time;
  const value =
    o.granularity === "second" && second > 0 ? `${base}:${pad2(second)}` : base;
  if (o.step && o.step > 0) {
    const snap = snapToStep(value, o.step);
    if (snap) return problem("step", [snap.lower, snap.upper]);
  }
  if (!endOfDay) {
    if (o.min && isValidPlainTime(o.min) && value < normal(o.min))
      return problem("min", [o.min]);
    if (o.max && isValidPlainTime(o.max) && value > normal(o.max))
      return problem("max", [o.max]);
  }
  const nextDay =
    endOfDay ||
    (o.relativeTo != null &&
      isValidPlainTime(o.relativeTo) &&
      nextOccurrence(value, o.relativeTo).nextDay);
  const display =
    showAs24 && o.hourCycle === 24
      ? "24:00"
      : formatPlainTime(value, {
          locale: o.locale,
          hourCycle: o.hourCycle,
          granularity: o.granularity,
        });
  return { kind: "time", value, nextDay, display };
}

/** "09:30" and "09:30:00" compare equal as strings once seconds are written out. */
function normal(t: PlainTime): string {
  return t.length === 5 ? t : secondsOf(t) === 0 ? t.slice(0, 5) : t;
}

/**
 * The server's reading of a time field posted without JavaScript: the wall
 * time of {@link readTimeText}, a completion it would have ghosted included
 * ("9" is 09:00), or `null` for anything else.
 */
export function parseTimeText(
  text: string,
  o: TimeTextOptions,
): PlainTime | null {
  let r = readTimeText(text, o);
  if (r.kind === "partial") r = readTimeText(text.trim() + r.ghost, o);
  return r.kind === "time" ? r.value : null;
}

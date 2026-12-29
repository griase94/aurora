/**
 * What a time field makes of its text: the grammar of `engines/date/time.ts`
 * plus what only a field needs. Which time a text means even where a rule
 * refuses it, whether the next key could still change that, how the text is
 * finished, and how long after a start it is.
 *
 * Pure: no DOM, no clock of its own.
 */
import {
  dayPeriodsOf,
  formatPlainTime,
  isValidPlainTime,
  plainTimeToMinutes,
  readTimeText,
  snapToStep,
  stepPlainTime,
  toAsciiDigits,
  type HourCycle,
  type PlainTime,
  type TimeTextRead,
  type TimeWords,
} from "../../../engines/date/time.js";

export const DAY = 1440;

/** How a text is read and which times are allowed. */
export interface TimeRules {
  locale: string;
  hourCycle: HourCycle;
  words: TimeWords;
  /** Minutes between allowed times, counted from midnight. */
  step?: number;
  min?: PlainTime;
  max?: PlainTime;
  /** The time this one follows: an end after its start. */
  start?: PlainTime;
  /** An end that is not later than its start is on the next day. */
  allowNextDay?: boolean;
}

/** The rules a time can break, without how it is written. */
export type TimeLimits = Pick<TimeRules, "step" | "min" | "max" | "start" | "allowNextDay">;

export type TimeProblem = "impossible" | "unknown" | "min" | "max" | "start" | "step";

export interface TimeReading {
  raw: string;
  /** The time the text means once finished, whether or not a rule allows it. */
  time: PlainTime | null;
  /** The text still lacks something: "9", "9:3", "no". */
  partial: boolean;
  /** What finishes it, drawn after it; only where the finished time is allowed. */
  ghost: string;
  problem: TimeProblem | null;
  /** The nearest allowed times, where the problem has some. */
  offers: PlainTime[];
  /** One more digit could still make another time: "103" on its way to "1030". */
  growing: boolean;
  /** On the 12-hour clock, no half of the day was named: AM or PM is the field's reading. */
  open: boolean;
  /** Not later than the start: the day after. */
  nextDay: boolean;
  /** Minutes after the start. */
  minutes: number | null;
  /** 0 to 1, NaN for an empty field. */
  progress: number;
}

/** `"HH:mm"` of a stored value (a database's seconds dropped), or "" for anything else. */
export function plainTimeOf(value: unknown): PlainTime | "" {
  return typeof value === "string" && isValidPlainTime(value) ? value.slice(0, 5) : "";
}

const tidy = (text: string) =>
  text.replace(/[\u00a0\u202f]/g, " ").replace(/[\u200e\u200f\u061c]/g, "");

/** The time as the field writes it: the locale's way, or `HH:mm` where the field could not read that back. */
export function displayTime(time: PlainTime | "", rules: Pick<TimeRules, "locale" | "hourCycle" | "words">): string {
  if (!time) return "";
  const text = tidy(formatPlainTime(time, { locale: rules.locale, hourCycle: rules.hourCycle }));
  const back = readTimeText(text, {
    locale: rules.locale,
    hourCycle: rules.hourCycle,
    words: rules.words,
  });
  return back.kind === "time" && back.value === time ? text : time;
}

/**
 * Whether `time` lies in the bounds. A `min` after `max` is a night: from 22:00
 * to 06:00. So is a start not before a `max` alone, for an end that may be on the next day.
 */
function boundProblem(time: PlainTime, rules: Omit<TimeLimits, "step">): "min" | "max" | null {
  const min = plainTimeOf(rules.min);
  const max = plainTimeOf(rules.max);
  if (min && max && min > max) return time >= min || time <= max ? null : "min";
  const start = plainTimeOf(rules.start);
  if (!min && max && rules.allowNextDay && start >= max) return time > start || time <= max ? null : "max";
  if (min && time < min) return "min";
  if (max && time > max) return "max";
  return null;
}

/** The first rule a time breaks. */
export function ruleProblem(time: PlainTime, rules: TimeLimits): "min" | "max" | "start" | "step" | null {
  const bound = boundProblem(time, rules);
  if (bound) return bound;
  const start = plainTimeOf(rules.start);
  if (start && !rules.allowNextDay && time <= start) return "start";
  return rules.step && snapToStep(time, rules.step) ? "step" : null;
}

/** Minutes from the start to `time`, the next day where it is not later; `null` without a start. */
export function minutesAfter(time: PlainTime, start: string | undefined): number | null {
  const from = plainTimeOf(start);
  if (!from) return null;
  const gap = plainTimeToMinutes(time) - plainTimeToMinutes(from);
  return gap > 0 ? gap : gap + DAY;
}

const fold = (word: string) => word.toLowerCase().replace(/[.\s]/g, "");

/** A word on its way: "no" for noon, "9 o'cl", the first letter of a half of the day. */
function unfinishedWord(text: string, rules: TimeRules): { ghost: string } | null {
  const tail = /(^|\d\s*)([\p{L}.'’]+)$/u.exec(text);
  if (!tail) return null;
  const typed = tail[2]!;
  const begins = (word: string) => fold(word).length > fold(typed).length && fold(word).startsWith(fold(typed));
  if (tail[1] === "") {
    const noon = rules.words.noon.filter(begins);
    const midnight = rules.words.midnight.filter(begins);
    if (noon.length && midnight.length) return { ghost: "" };
    const word = [...noon, ...midnight].sort((a, b) => a.length - b.length)[0];
    if (word) return { ghost: word.toLowerCase().startsWith(typed.toLowerCase()) ? word.slice(typed.length) : "" };
  }
  const halves = dayPeriodsOf(rules.locale);
  const others = [halves.am, halves.pm, "am", "pm", ...rules.words.am, ...rules.words.pm];
  // A half of the day alone still waits for its hour ("오후" before "9").
  if (tail[1] === "" && others.some((w) => fold(w).startsWith(fold(typed)))) return { ghost: "" };
  return tail[1] !== "" && [...others, ...rules.words.hourSuffix].some(begins) ? { ghost: "" } : null;
}

/** Read what stands in the field. */
export function readTime(raw: string, rules: TimeRules): TimeReading {
  const start = plainTimeOf(rules.start);
  const loose = (text: string): TimeTextRead =>
    readTimeText(text, {
      locale: rules.locale,
      hourCycle: rules.hourCycle,
      words: rules.words,
      relativeTo: rules.hourCycle === 12 ? start || null : null,
    });
  const out: TimeReading = {
    raw,
    time: null,
    partial: false,
    ghost: "",
    problem: null,
    offers: [],
    growing: false,
    open: false,
    nextDay: false,
    minutes: null,
    progress: NaN,
  };
  const text = raw.trimEnd();
  let read = loose(text);
  if (read.kind === "empty") return out;
  out.progress = 1;

  let ghost = "";
  if (read.kind === "partial") {
    out.partial = true;
    out.progress = read.progress;
    ghost = read.ghost;
    read = loose(text + ghost);
  } else if (read.kind === "problem" && read.reason === "unknown") {
    const word = unfinishedWord(text, rules);
    if (word) {
      out.partial = true;
      out.progress = 0.5;
      ghost = word.ghost;
      if (ghost) read = loose(text + ghost);
    }
  }

  out.growing = out.partial || canGrow(toAsciiDigits(text), loose);
  if (read.kind === "problem") {
    out.problem = read.reason === "impossible" ? "impossible" : "unknown";
    out.offers = read.suggestions.filter((t) => ruleProblem(t, rules) === null);
    return out;
  }
  if (read.kind !== "time") return out;

  let time = read.value;
  if (rules.hourCycle === 12) {
    const am = loose(`${text}${ghost} am`);
    const pm = loose(`${text}${ghost} pm`);
    if (am.kind === "time" && pm.kind === "time" && am.value !== pm.value) {
      out.open = true;
      // Between 13:00 and 18:00 a "2" is the afternoon's. A start has chosen already.
      if (!start) {
        const morning = boundProblem(am.value, rules) === null;
        const afternoon = boundProblem(pm.value, rules) === null;
        if (morning !== afternoon) time = morning ? am.value : pm.value;
      }
    }
  }
  out.time = time;
  out.minutes = minutesAfter(time, start);
  out.nextDay = start !== "" && time <= start;
  out.problem = ruleProblem(time, rules);
  if (out.problem === "step" && rules.step) {
    const marks = snapToStep(time, rules.step)!;
    out.offers = [marks.lower, marks.upper].filter(
      // The mark after the day's last one is midnight: another day, not a neighbour.
      (t, i) => ruleProblem(t, rules) === null && (i === 0 || t > time || !!rules.allowNextDay),
    );
  }
  if (out.problem === null) {
    const half = halfOf(time, rules);
    const shown = displayTime(time, rules);
    // The half is drawn too, where the locale writes it at the end.
    out.ghost = ghost + (out.open && shown.endsWith(half) ? ` ${half}` : "");
  }
  return out;
}

/** The locale's word for the half of the day `time` is in. */
export function halfOf(time: PlainTime, rules: Pick<TimeRules, "locale">): string {
  const halves = dayPeriodsOf(rules.locale);
  return tidy(time < "12:00" ? halves.am : halves.pm);
}

/**
 * The halves of the day a word could begin, typed letter by letter: "p" and
 * "p.m" the second, a letter both begin with ("오") the two of them.
 */
export function halvesBegunBy(typed: string, rules: Pick<TimeRules, "locale" | "words">): { am: boolean; pm: boolean } {
  const text = fold(typed);
  // The short forms every language takes, whatever else begins with that letter.
  if (text === "a" || text === "p") return { am: text === "a", pm: text === "p" };
  const halves = dayPeriodsOf(rules.locale);
  const begins = (words: string[]) => text !== "" && words.some((w) => fold(w).startsWith(text));
  return {
    am: begins([halves.am, "am", ...rules.words.am]),
    pm: begins([halves.pm, "pm", ...rules.words.pm]),
  };
}

/** The same time in the other half of the day. */
export const otherHalf = (time: PlainTime): PlainTime => stepPlainTime(time, DAY / 2).time;

/** Whether more digits after these could name a time. */
function canGrow(digits: string, read: (text: string) => TimeTextRead): boolean {
  if (!/^\d{1,3}$/.test(digits)) return false;
  for (let d = 0; d <= 9; d++) {
    const next = `${digits}${d}`;
    const r = read(next);
    if (r.kind === "time" || r.kind === "partial" || canGrow(next, read)) return true;
  }
  return false;
}

/**
 * The times a field offers and the one an arrow key goes to. Pure.
 */
import { formatDurationToParts } from "../../../engines/date/duration.js";
import {
  minutesToPlainTime,
  plainTimeToMinutes,
  type PlainTime,
} from "../../../engines/date/time.js";
import { DAY, minutesAfter, plainTimeOf, ruleProblem, type TimeRules } from "./time-reading.js";

/**
 * The list of times: a named distance, a distance in minutes, the times
 * themselves (`["08:00", "12:30"]`), or `none` for no list and no button.
 */
export type TimeFieldChoices = "quarter-hour" | "half-hour" | "hour" | "none" | number | readonly string[];

export interface TimeOption {
  time: PlainTime;
  /** The day after the start. */
  nextDay: boolean;
  /** Minutes after the start; `null` without one. */
  minutes: number | null;
}

type Limits = Pick<TimeRules, "step" | "min" | "max" | "start" | "allowNextDay">;

const NAMED: Record<string, number> = { "quarter-hour": 15, "half-hour": 30, hour: 60 };

/** The smallest multiple of `step` that is not below `wanted`. */
const onSteps = (wanted: number, step: number | undefined) =>
  step && step > 0 ? Math.ceil(wanted / step) * step : wanted;

/** Every time on offer, in the order they come: through the day, after a start, or through a night from its `min`. */
export function timeOptions(choices: TimeFieldChoices | undefined, limits: Limits): TimeOption[] {
  if (choices === "none") return [];
  const start = plainTimeOf(limits.start);
  let times: PlainTime[];
  if (choices !== undefined && typeof choices === "object") {
    times = [...new Set(choices.map(plainTimeOf).filter(Boolean))].sort();
  } else {
    // Left open, the distance follows the steps: half an hour, or the first step past it.
    const asked =
      choices === undefined ? onSteps(30, limits.step) : typeof choices === "number" ? choices : NAMED[choices]!;
    const gap = Math.max(1, Math.round(asked) || 30);
    // Counted from the start, so every length is a round one, unless the steps rule that out.
    const from = start ? plainTimeToMinutes(start) : 0;
    const round = !!start && (!limits.step || (from % limits.step === 0 && gap % limits.step === 0));
    times = [];
    for (let m = round ? from % gap : 0; m < DAY; m += gap) times.push(minutesToPlainTime(m).time);
  }
  const out = times
    .filter((time) => ruleProblem(time, limits as TimeRules) === null)
    .map((time) => ({ time, nextDay: start !== "" && time <= start, minutes: minutesAfter(time, start) }));
  const { place } = lineOf(limits);
  // The start's own time a day later is no end anybody means to pick.
  return out.filter((o) => o.minutes !== DAY).sort((a, b) => place(a.time) - place(b.time));
}

/** The option the list opens at: the value or the last one before it, else `openAt`, else the first after a start, else now. */
export function openingIndex(
  options: readonly TimeOption[],
  at: Limits & { value: string; openAt?: string; now: PlainTime },
): number {
  if (!options.length) return -1;
  const { place, from } = lineOf(at);
  const before = (time: string) =>
    Math.max(0, options.findLastIndex((o) => place(o.time) <= place(time)));
  const value = plainTimeOf(at.value);
  if (value) return before(value);
  const wanted = plainTimeOf(at.openAt);
  if (wanted) return before(wanted);
  if (plainTimeOf(at.start)) return 0;
  // By day a night's list opens at its first time, not at its last.
  return from && place(at.now) > place(options.at(-1)!.time) ? 0 : before(at.now);
}

export interface TimeStep {
  time: PlainTime;
  /** Nothing further on that side: the step stayed, and this is the rule that ends it. */
  wall: { rule: "min" | "max" | "start"; time: PlainTime } | null;
}

/**
 * Where an arrow key goes: the next allowed quarter of an hour (or step), with
 * `big` an hour. It lands on such a mark or, by the hour, on the same minute;
 * never on a bound that is neither. Through midnight only where nothing bounds
 * the day. `null` while an empty field has no time to begin with.
 */
export function stepTime(
  from: PlainTime | null,
  dir: 1 | -1,
  big: boolean,
  o: Limits & { openAt?: string; now: PlainTime },
): TimeStep | null {
  const unit = o.step && o.step > 0 ? o.step : 15;
  const start = plainTimeOf(o.start);
  const min = plainTimeOf(o.min);
  const max = plainTimeOf(o.max);
  const free = !start && !min && !max;
  const line = lineOf(o);
  const timeAt = (p: number) => minutesToPlainTime(line.from + p).time;
  const allowed = (p: number) => ruleProblem(timeAt(p), o as TimeRules) === null;
  const onMark = (p: number) => plainTimeToMinutes(timeAt(p)) % unit === 0 && allowed(p);
  /** The first mark from `p` on, inside the line. */
  const scan = (p: number, by: 1 | -1, until = by > 0 ? line.last : line.first): number | null => {
    for (let at = p; by > 0 ? at <= until : at >= until; at += by) if (onMark(at)) return at;
    return null;
  };

  if (from === null) {
    // The next time from there on; past the last one, the first of the line.
    const wanted = plainTimeOf(o.openAt) || start || o.now;
    const first = scan(Math.max(line.first, line.place(wanted)), 1) ?? scan(line.first, 1);
    return first === null ? null : { time: timeAt(first), wall: null };
  }

  const at = line.place(from);
  if (free) {
    const goal = at + dir * 60;
    if (big && allowed(goal)) return { time: timeAt(goal), wall: null };
    const next = scan(big ? goal : at + dir, big ? (-dir as 1 | -1) : dir, big ? at + dir : at + dir * DAY);
    return { time: timeAt(next ?? scan(at + dir, dir, at + dir * DAY) ?? at), wall: null };
  }
  let next: number | null = null;
  if (big) {
    const goal = at + dir * 60;
    if (goal >= line.first && goal <= line.last && allowed(goal)) next = goal;
    // The last mark on the way there; steps longer than an hour have theirs behind it.
    else next = scan(Math.max(line.first, Math.min(line.last, goal)), -dir as 1 | -1, at + dir);
  }
  next ??= scan(dir > 0 ? Math.max(at + 1, line.first) : Math.min(at - 1, line.last), dir);
  // A refused time goes back among the allowed ones, whichever key is pressed.
  if (next === null && !allowed(at)) next = scan(at, -dir as 1 | -1);
  if (next !== null) return { time: timeAt(next), wall: null };
  if (dir < 0) {
    if (start && (!min || min <= start || o.allowNextDay)) return { time: from, wall: { rule: "start", time: start } };
    return { time: from, wall: min ? { rule: "min", time: min } : null };
  }
  const last = max || (start && !o.allowNextDay ? "23:59" : "");
  return { time: from, wall: last ? { rule: "max", time: last } : null };
}

/**
 * The allowed day as one line: from a start, through a night from its `min`,
 * else from midnight. `place` is a time's minute on it.
 */
function lineOf(o: Limits): { from: number; first: number; last: number; place: (time: PlainTime) => number } {
  const start = plainTimeOf(o.start);
  const min = plainTimeOf(o.min);
  const max = plainTimeOf(o.max);
  const minutes = plainTimeToMinutes;
  if (start) {
    const from = minutes(start);
    return {
      from,
      first: 1,
      last: DAY - 1 - (o.allowNextDay ? 0 : from),
      place: (time) => (o.allowNextDay ? minutesAfter(time, start)! : minutes(time) - from),
    };
  }
  const from = min && max && min > max ? minutes(min) : 0;
  return { from, first: 0, last: DAY - 1, place: (time) => (minutes(time) - from + DAY) % DAY };
}

/** "1 hr 30 min": a length in the locale's words, without the comma a list would have. */
export function lengthText(minutes: number, locale: string): string {
  return formatDurationToParts(minutes, "minute", { locale })
    .map((p) => (p.type === "literal" && /^\s*[,،、]\s*$/.test(p.value) ? " " : p.value))
    .join("");
}

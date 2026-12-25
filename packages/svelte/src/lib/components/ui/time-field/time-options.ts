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

/** Every time on offer, in the order of the day; after a start, from the first one after it. */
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
  // The start's own time a day later is no end anybody means to pick.
  return start
    ? out.filter((o) => o.minutes !== DAY).sort((a, b) => a.minutes! - b.minutes!)
    : out;
}

/** The option the list opens at: the value or the last one before it, else `openAt`, else the first after a start, else now. */
export function openingIndex(
  options: readonly TimeOption[],
  at: { value: string; openAt?: string; now: PlainTime; start?: string },
): number {
  if (!options.length) return -1;
  const rank = (time: string) => minutesAfter(time, at.start) ?? plainTimeToMinutes(time);
  const before = (time: string) =>
    Math.max(0, options.findLastIndex((o) => rank(o.time) <= rank(time)));
  const value = plainTimeOf(at.value);
  if (value) return before(value);
  const wanted = plainTimeOf(at.openAt);
  if (wanted) return before(wanted);
  return plainTimeOf(at.start) ? 0 : before(at.now);
}

export interface TimeStep {
  time: PlainTime;
  /** The step met the first or last time allowed and stayed. */
  wall: "min" | "max" | "start" | null;
}

/**
 * Where an arrow key goes: the next quarter of an hour (or `step`), with
 * `big` a whole hour. Through midnight only where nothing bounds the day.
 */
export function stepTime(
  from: PlainTime | null,
  dir: 1 | -1,
  big: boolean,
  o: Limits & { openAt?: string; now: PlainTime },
): TimeStep {
  const step = o.step && o.step > 0 ? o.step : undefined;
  const unit = big ? onSteps(60, step) : (step ?? 15);
  const start = plainTimeOf(o.start);
  const min = plainTimeOf(o.min);
  const max = plainTimeOf(o.max);
  // A night, from 22:00 to 06:00, goes through midnight as well.
  const night = !!min && !!max && min > max;
  const free = !start && (night || (!min && !max));
  const down = (m: number, by: number) => Math.floor(m / by) * by;
  const up = (m: number, by: number) => Math.ceil(m / by) * by;

  // Minutes on one line: an end on the next day goes on past 1440.
  let lo = 0;
  let hi = DAY - 1;
  let floor: TimeStep["wall"] = "min";
  if (start) {
    lo = plainTimeToMinutes(start) + 1;
    floor = "start";
    if (o.allowNextDay) hi = plainTimeToMinutes(start) + DAY;
  }
  if (!o.allowNextDay && !night) {
    if (min && plainTimeToMinutes(min) >= lo) {
      lo = plainTimeToMinutes(min);
      floor = "min";
    }
    if (max) hi = Math.min(hi, plainTimeToMinutes(max));
  }
  if (step) {
    lo = up(lo, step);
    hi = down(hi, step);
  }
  const place = (time: PlainTime) => {
    const m = plainTimeToMinutes(time);
    return start && o.allowNextDay && time <= start ? m + DAY : m;
  };
  const clamp = (m: number) => Math.max(lo, Math.min(hi, m));
  const timeOf = (m: number) => minutesToPlainTime(m).time;

  if (from === null) {
    const asked = plainTimeOf(o.openAt);
    const first = asked ? place(asked) : start ? up(lo, step ?? 15) : up(plainTimeToMinutes(o.now), step ?? 15);
    return { time: timeOf(hi < lo ? first : clamp(first)), wall: null };
  }
  const at = place(from);
  let next: number;
  if (big) {
    next = at + dir * unit;
    if (step) next = dir > 0 ? down(next, step) : up(next, step);
  } else {
    next = dir > 0 ? down(at, unit) + unit : up(at, unit) - unit;
  }
  if (free) return { time: timeOf(next), wall: null };
  if (hi < lo) return { time: from, wall: floor };
  const held = clamp(next);
  return { time: timeOf(held), wall: held === at ? (dir > 0 ? "max" : floor) : null };
}

/** "1 hr 30 min": a length in the locale's words, without the comma a list would have. */
export function lengthText(minutes: number, locale: string): string {
  return formatDurationToParts(minutes, "minute", { locale })
    .map((p) => (p.type === "literal" && /^\s*[,،、]\s*$/.test(p.value) ? " " : p.value))
    .join("");
}

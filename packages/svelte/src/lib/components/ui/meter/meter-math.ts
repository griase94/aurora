/**
 * What a meter knows before it draws: how much of the whole, where that
 * stands, and shares in whole percent that add up. Pure, so every edge is a
 * unit test and not a picture.
 */

/** `goal`: full is good. `limit`: full is the end of what is allowed. */
export type MeterMeaning = "goal" | "limit";

/** Where a limit starts to warn: a named share, or one between 0 and 1. */
export type MeterWarnAt = "early" | "regular" | "late" | number;

/**
 * How a meter stands. A goal is `empty`, `partial` or `full`; a limit is
 * `clear`, `near`, `reached` (exactly at it, still allowed) or `over`.
 */
export type MeterStatus =
  | "empty"
  | "partial"
  | "full"
  | "clear"
  | "near"
  | "reached"
  | "over";

/** The share at which each named `warnAt` starts to warn. */
export const WARN_AT = { early: 0.7, regular: 0.8, late: 0.9 } as const;

/**
 * Binary fractions fall a hair short of the decimal they stand for, or past
 * it. Narrow enough that one cent on ten million is still a cent.
 */
const HAIR = 1e-12;

/** `value`, or `max` itself where only the rounding of fractions parts them. */
export const snap = (value: number, max: number): number =>
  Number.isFinite(max) && Math.abs(value - max) <= Math.abs(max) * HAIR
    ? max
    : value;

/** The warning share of a `warnAt`; one outside 0 to 1 falls back to `regular`. */
export function warnShare(warnAt: MeterWarnAt): number {
  if (typeof warnAt !== "number") return WARN_AT[warnAt];
  return warnAt > 0 && warnAt < 1 ? warnAt : WARN_AT.regular;
}

export interface Measure {
  status: MeterStatus;
  /** `max` is a whole something can be a part of: finite and above zero. */
  whole: boolean;
  /** `value / max`, above 1 past the whole; 0 without a whole or below zero. */
  share: number;
  /** The fill: nothing, a part with room left at the end, or all of the bar. */
  fill: "none" | "part" | "all";
  /**
   * Where the bar is cut, as a share of it: the warning mark while it is
   * still ahead of the fill, or past the limit the limit itself, on a bar that
   * then measures the value.
   */
  notch: number | undefined;
}

export function measure(
  value: number,
  max: number,
  meaning: MeterMeaning = "goal",
  warnAt: MeterWarnAt = "regular",
): Measure {
  const whole = Number.isFinite(max) && max > 0;
  const amount = drawable(snap(value, max));

  if (!whole) {
    // An allowance of nothing is still exceeded by something.
    const over = meaning === "limit" && max === 0 && amount > 0;
    return {
      status: over ? "over" : meaning === "limit" ? "clear" : "empty",
      whole,
      share: 0,
      fill: "none",
      notch: undefined,
    };
  }

  const share = amount / max;
  const fill = amount === 0 ? "none" : amount < max ? "part" : "all";
  if (meaning === "goal")
    return {
      status: fill === "none" ? "empty" : fill === "part" ? "partial" : "full",
      whole,
      share,
      fill,
      notch: undefined,
    };

  const warn = warnShare(warnAt);
  const status =
    amount > max
      ? "over"
      : amount === max
        ? "reached"
        : share >= warn - HAIR
          ? "near"
          : "clear";
  return {
    status,
    whole,
    share,
    fill,
    // Once passed the mark has nothing left to say: the colour and the sign do.
    notch:
      status === "over" ? max / amount : status === "clear" ? warn : undefined,
  };
}

/** A share in whole percent; `little` for one above zero that rounds to none. */
export interface Percent {
  percent: number;
  little: boolean;
}

/**
 * Rounds down below the whole, so 99.6 % never reads as done, and to the
 * nearest above it.
 */
export function percentOf(given: number, max: number): Percent {
  const value = snap(given, max);
  const exact = (value * 100) / max;
  if (value > 0 && exact < 1 - HAIR) return { percent: 0, little: true };
  if (value >= max) return { percent: Math.round(exact), little: false };
  if (value <= 0) return { percent: Math.trunc(exact) || 0, little: false };
  return { percent: Math.min(99, Math.floor(exact + HAIR)), little: false };
}

/** The part of a value a bar can draw. */
export const drawable = (value: number): number =>
  Number.isFinite(value) ? Math.max(0, value) : 0;

/**
 * Whole shares of `units` that add up to it (largest remainder): each value
 * gets its share rounded down, and the units left go to the largest rests,
 * the earlier one first when two are equal. The one exception: beside parts
 * too small for a unit the largest stops one short of all.
 */
export function roundShares(values: readonly number[], units = 100): number[] {
  const amounts = values.map(drawable);
  const total = amounts.reduce((sum, n) => sum + n, 0);
  if (!(total > 0)) return amounts.map(() => 0);
  const exact = amounts.map((n) => (n / total) * units);
  const shares = exact.map((n) => Math.floor(n + HAIR));
  const left = units - shares.reduce((sum, n) => sum + n, 0);
  exact
    .map((n, index) => ({ index, rest: n - shares[index]! }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index)
    .slice(0, Math.max(0, left))
    .forEach(({ index }) => (shares[index]! += 1));
  // Beside another part, however small, nothing is the whole.
  const parts = amounts.filter((n) => n > 0).length;
  return parts > 1 ? shares.map((n) => Math.min(n, units - 1)) : shares;
}

/**
 * The lightest step of ink, in percent: about 2:1 off the card and 1.7:1 off
 * the track, so the last part is still a part and not the free rest.
 */
export const LIGHTEST_INK = 35;

/**
 * How much ink the part at `index` of `count` takes, in percent: the first
 * the most, the last {@link LIGHTEST_INK}, the rest evenly between. Up to four
 * steps, each is at least 1.6:1 to the next in both themes; three are 2:1.
 */
export function inkStep(index: number, count: number): number {
  if (count < 2) return 100;
  // Two need no light step to tell them apart: the second keeps 3:1 off the card.
  if (count === 2) return index === 0 ? 100 : 57;
  return Math.round(100 - (index * (100 - LIGHTEST_INK)) / (count - 1));
}

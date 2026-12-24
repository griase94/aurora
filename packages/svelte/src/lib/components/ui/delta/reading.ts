/**
 * What a change says, apart from how it is drawn: its direction, whether a
 * percentage is a number people can use, and whether the direction is good.
 */

/** Where the figure went: `level` while the change is too small to name. */
export type DeltaDirection = "up" | "down" | "level";
/** Which direction is the good one; `neither` makes no judgement. */
export type DeltaBetter = "up" | "down" | "neither";
/** What the change is told in. */
export type DeltaMeasure = "percent" | "amount" | "both";

/** Below half a percent a rounded percentage reads "0 %". */
export const LEVEL_BELOW = 0.005;
/** What adding fractions leaves behind (0.1 + 0.2 against 0.3), relative to the figures: no movement. */
const NOISE = 1e-12;

export interface DeltaReading {
  direction: DeltaDirection;
  /** Nothing changed at all; `false` for a change too small to name. */
  exact: boolean;
  /** The change in the figure's own unit, without its sign. */
  amount: number;
  /** The change as a share of `previous`, without its sign; `null` where there is none to speak of. */
  share: number | null;
}

export interface DeltaFigures {
  value?: number;
  previous?: number;
  change?: number;
}

/**
 * Reads a change; `null` when a figure is missing, `NaN` or infinite. A
 * percentage needs a base above zero and a figure that has not crossed it:
 * from 0 there is none, and "150 % less" is no number people can use. The
 * amount speaks then. It is level when it prints as zero does.
 */
export function readDelta(
  { value = NaN, previous = NaN, change }: DeltaFigures,
  measure: DeltaMeasure = "percent",
  print: (amount: number) => string = String,
): DeltaReading | null {
  const moved = change ?? value - previous;
  if (!Number.isFinite(moved)) return null;
  const amount = Math.abs(moved);
  const scale =
    change === undefined ? Math.max(Math.abs(value), Math.abs(previous)) : 0;
  const exact = amount <= scale * NOISE;
  const share =
    change === undefined && previous > 0 && value >= 0
      ? amount / previous
      : null;
  const level =
    exact ||
    (measure === "percent" && share !== null
      ? share < LEVEL_BELOW
      : print(amount) === print(0));
  return {
    direction: level ? "level" : moved > 0 ? "up" : "down",
    exact,
    amount,
    share,
  };
}

/** Whether a direction is good; `undefined` where nobody said, or nothing moved. */
export function judge(
  direction: DeltaDirection,
  better: DeltaBetter,
): "good" | "bad" | undefined {
  if (better === "neither" || direction === "level") return undefined;
  return direction === better ? "good" : "bad";
}

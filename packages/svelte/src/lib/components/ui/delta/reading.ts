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

/** Below half a percent a rounded percentage reads "0 %": the figure stayed. */
export const LEVEL_BELOW = 0.005;

export interface DeltaReading {
  direction: DeltaDirection;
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
 * Reads a change. A percentage needs a base above zero: from 0 there is none,
 * and from a negative base its sign turns round, so the amount speaks then.
 */
export function readDelta(
  { value = 0, previous = 0, change }: DeltaFigures,
  measure: DeltaMeasure = "percent",
): DeltaReading {
  const moved = change ?? value - previous;
  const share =
    change === undefined && previous > 0 ? Math.abs(moved) / previous : null;
  const level =
    moved === 0 || (measure !== "amount" && share !== null && share < LEVEL_BELOW);
  return {
    direction: level ? "level" : moved > 0 ? "up" : "down",
    amount: Math.abs(moved),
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

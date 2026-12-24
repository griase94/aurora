/**
 * The geometry of a sparkline: values to a drawing of 100 by 100 units that
 * the component stretches to its box, so nothing is measured in the browser
 * and the server draws the same line.
 */

/** Where the scale starts: fitted to the data, or at zero. */
export type SparklineBaseline = "auto" | "zero";

export interface SparkPoint {
  /** The item's place in the series, gaps included. */
  index: number;
  value: number;
  /** 0 at the start of time, 100 at its end. */
  x: number;
  /** 0 at the top, 100 at the bottom. */
  y: number;
}

/** A series with at least one value. */
export interface Spark {
  /** The values that are there, in order. */
  points: [SparkPoint, ...SparkPoint[]];
  last: SparkPoint;
  lowest: SparkPoint;
  highest: SparkPoint;
  /** How many items have no value. */
  missing: number;
  /** The path of the line, broken at every gap; empty for one or two values. */
  line: string;
  /** The path of the layer under it. */
  area: string;
  /** Points no line reaches: between two gaps, or a series too short for a line. */
  lone: SparkPoint[];
  /** Every value is the same. */
  flat: boolean;
  /** The height of zero, only where the values cross it. */
  zero: number | null;
}

/** The air a fitted scale leaves above and below, as a share of the range. */
const ROOM = 0.1;
/** What adding fractions leaves behind, relative to the values: no movement. */
const NOISE = 1e-12;
/** Two values are a change, not a course: from here on a line is drawn. */
const LINE_FROM = 3;

const round = (n: number) => Math.round(n * 100) / 100;
const at = ({ x, y }: SparkPoint) => `${x} ${y}`;

export function sparkOf(
  values: readonly (number | null | undefined)[],
  baseline: SparklineBaseline = "auto",
): Spark | null {
  const known = values.flatMap((value, index) =>
    typeof value === "number" && Number.isFinite(value)
      ? [{ index, value }]
      : [],
  );
  let lo = Infinity;
  let hi = -Infinity;
  for (const { value } of known) {
    lo = Math.min(lo, value);
    hi = Math.max(hi, value);
  }
  const flat = hi - lo <= Math.max(Math.abs(lo), Math.abs(hi)) * NOISE;
  if (flat) hi = lo;

  // A fitted scale has air, but never reaches past zero into a sign the data
  // does not have.
  const room = (hi - lo) * ROOM;
  const from =
    baseline === "zero"
      ? Math.min(0, lo)
      : lo >= 0
        ? Math.max(0, lo - room)
        : lo - room;
  const to =
    baseline === "zero"
      ? Math.max(0, hi)
      : hi <= 0
        ? Math.min(0, hi + room)
        : hi + room;
  const span = to - from;
  // A flat series is drawn at one height, whatever the last digits say.
  const height = (value: number) =>
    span > 0
      ? round((1 - ((flat ? lo : value) - from) / span) * 100)
      : baseline === "zero"
        ? 100
        : 50;

  const end = values.length - 1;
  const points = known.map(({ index, value }) => ({
    index,
    value,
    x: end > 0 ? round((index / end) * 100) : 100,
    y: height(value),
  }));
  const [first, ...others] = points;
  if (!first) return null;

  const runs: [SparkPoint, ...SparkPoint[]][] = [];
  let previous: SparkPoint | undefined;
  for (const point of points) {
    const run = runs[runs.length - 1];
    if (run && previous && point.index === previous.index + 1) run.push(point);
    else runs.push([point]);
    previous = point;
  }
  const drawn =
    points.length < LINE_FROM ? [] : runs.filter((run) => run.length > 1);
  const zero = lo < 0 && hi > 0 ? height(0) : null;
  // The layer lies between the line and the side zero is on: below what is
  // positive, above what is negative, so a deeper shortfall has more of it.
  const ground = zero ?? (lo >= 0 ? 100 : 0);

  return {
    points: [first, ...others],
    last: others[others.length - 1] ?? first,
    lowest: points.find((p) => p.value === lo) ?? first,
    highest: points.find((p) => p.value === hi) ?? first,
    missing: values.length - points.length,
    line: drawn.map((run) => `M${run.map(at).join("L")}`).join(""),
    area: drawn
      .map(
        (run) =>
          `M${run[0].x} ${ground}L${run.map(at).join("L")}L${(run[run.length - 1] ?? run[0]).x} ${ground}Z`,
      )
      .join(""),
    lone:
      points.length < LINE_FROM
        ? points
        : runs.flatMap((run) => (run.length === 1 ? run : [])),
    flat,
    zero,
  };
}

/** The point whose place in time is closest to `x` (0 to 100). */
export function nearest(points: Spark["points"], x: number): SparkPoint {
  return points.reduce((best, point) =>
    Math.abs(point.x - x) < Math.abs(best.x - x) ? point : best,
  );
}

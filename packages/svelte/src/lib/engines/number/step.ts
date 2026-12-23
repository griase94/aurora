/**
 * Stepping and bounds on whole numbers of the smallest digit in play, so
 * 0.1 + 0.2 is 0.3 and a hundred steps of 0.05 land on 5.
 */

export interface NumberRange {
  /** The smallest value; also where the grid of `step` starts (0 without one). */
  min?: number;
  /** The largest value. */
  max?: number;
  /** The grid a value stands on. Without one, any value between the bounds is allowed. */
  step?: number;
}

/** What is wrong with a value, by the names of the browser's `ValidityState`. */
export type NumberProblem = "rangeUnderflow" | "rangeOverflow" | "stepMismatch";

/** The fraction digits a number needs: 2 for 0.25, 7 for 1e-7. */
export function fractionDigits(value: number): number {
  const [base = "", exponent = "0"] = String(value).split("e");
  return Math.max(0, (base.split(".")[1]?.length ?? 0) - Number(exponent));
}

/** The numbers as whole multiples of the smallest digit any of them needs, and the way back. */
function whole(values: readonly number[]) {
  const digits = Math.min(12, Math.max(0, ...values.map(fractionDigits)));
  const scale = 10 ** digits;
  return {
    up: (n: number) => Math.round(n * scale),
    down: (n: number) => n / scale,
  };
}

/** The multiple of `step` from `base` at or beside `value`: `near`, `floor` or `ceil`. */
function onGrid(
  value: number,
  base: number,
  step: number,
  how: "near" | "floor" | "ceil",
): number {
  const count = (value - base) / step;
  const to =
    how === "floor"
      ? Math.floor(count)
      : how === "ceil"
        ? Math.ceil(count)
        : Math.sign(count) * Math.round(Math.abs(count));
  return base + to * step;
}

/**
 * The nearest allowed value: inside the bounds and, with a `step`, on its
 * grid. A maximum the grid does not meet gives the last step below it.
 *
 *   clampNumber(14, { min: 0, max: 10 })                  // 10
 *   clampNumber(14, { min: 0, max: 10, step: 4 })         // 8
 */
export function clampNumber(
  value: number,
  { min, max, step }: NumberRange,
): number {
  const { up, down } = whole([value, min ?? 0, max ?? 0, step ?? 0]);
  const low = min === undefined ? -Infinity : up(min);
  const high = max === undefined ? Infinity : up(max);
  const base = min === undefined ? 0 : low;
  const grid = step && step > 0 ? up(step) : 0;
  let next = up(value);
  if (grid) next = onGrid(next, base, grid, "near");
  if (next > high) next = grid ? onGrid(high, base, grid, "floor") : high;
  if (next < low) next = low;
  return down(next) + 0;
}

/**
 * The value one step on, `amount` up or down. An empty field starts from 0;
 * a value between two steps goes to the next one in that direction; a bound
 * holds.
 *
 *   stepNumber(null, 1, { min: 0 })                       // 1
 *   stepNumber(1.3, 0.5, { step: 0.5 })                   // 1.5
 */
export function stepNumber(
  value: number | null,
  amount: number,
  range: NumberRange,
): number {
  const { min, step } = range;
  const from = value ?? 0;
  const { up, down } = whole([from, amount, min ?? 0, step ?? 0]);
  let start = up(from);
  if (step && step > 0) {
    start = onGrid(
      start,
      min === undefined ? 0 : up(min),
      up(step),
      amount > 0 ? "floor" : "ceil",
    );
  }
  return clampNumber(down(start + up(amount)), range);
}

/** What is wrong with a value inside a range, or `null`. */
export function numberProblem(
  value: number,
  range: NumberRange,
): NumberProblem | null {
  if (range.min !== undefined && value < range.min) return "rangeUnderflow";
  if (range.max !== undefined && value > range.max) return "rangeOverflow";
  if (range.step) {
    // A computed value may miss its step by a float's last digit (0.1 + 0.2).
    const off = Math.abs(
      clampNumber(value, { min: range.min, step: range.step }) - value,
    );
    if (off > 1e-9 * Math.max(1, Math.abs(value))) return "stepMismatch";
  }
  return null;
}

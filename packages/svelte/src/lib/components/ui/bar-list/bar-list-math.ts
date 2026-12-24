/**
 * The one ruler of a BarList: where zero stands, how long a bar is, and from
 * which width a row's figures stand beside its bar. Pure, so every edge is a
 * unit test and not a picture.
 */
import { MINUS_SIGN } from "../../../engines/money/format.js";

/** On which sides of zero the ruler has room. */
export type RulerSides = "above" | "below" | "both";

export interface Ruler {
  /** Where zero stands, as a share of the ruler from its start. */
  zero: number;
  sides: RulerSides;
  /** How long a value's bar is, as a share of the ruler: the same measure above and below zero. */
  lengthOf: (value: number) => number;
}

/**
 * The ruler all of `values` fit on. It always holds zero, because a bar that
 * starts elsewhere lies about its length. `min` and `max` can only widen it.
 */
export function rulerOf(
  values: readonly number[],
  min?: number,
  max?: number,
): Ruler {
  let low = 0;
  let high = 0;
  for (const n of [...values, min, max]) {
    if (n === undefined || !Number.isFinite(n)) continue;
    low = Math.min(low, n);
    high = Math.max(high, n);
  }
  // Measured in its larger side first, so the span of two huge ends stays finite.
  const unit = Math.max(high, -low);
  const span = unit > 0 ? high / unit - low / unit : 0;
  const share = (n: number) =>
    span > 0 && Number.isFinite(n) ? Math.abs(n) / unit / span : 0;
  return {
    zero: share(low),
    sides: low < 0 ? (high > 0 ? "both" : "below") : "above",
    lengthOf: share,
  };
}

/** `format(value)` with the true minus: `Intl` writes a hyphen, and so do most formatters. */
export function signed(value: number, format: (n: number) => string): string {
  // `Intl` writes the zero below zero as "-0".
  if (value === 0) return format(0);
  const text = format(value);
  return value < 0 ? text.replace("-", MINUS_SIGN) : text;
}

/** The widths, in rem, from which a row's figures may stand beside its bar. */
export const ROOMS = [12, 14, 16, 20, 24] as const;
export type Room = (typeof ROOMS)[number];

/** The least width of a bar beside its figures, and the gap between two columns. */
const BAR = 6;
const GAP = 0.75;
/** A character of an amount and of a detail, on the generous side. */
const AMOUNT_CHAR = 0.5;
const DETAIL_CHAR = 0.45;
/** From here on a detail wraps. */
const DETAIL_MOST = 10;

/**
 * The first of {@link ROOMS} that holds a bar, the longest amount and the
 * longest detail. A container query cannot ask for the width of a text, so the
 * text is counted: the same on the server and in the browser.
 */
export function roomFor(amountChars: number, detailChars: number): Room {
  const need =
    BAR +
    GAP +
    amountChars * AMOUNT_CHAR +
    (detailChars > 0
      ? GAP + Math.min(DETAIL_MOST, detailChars * DETAIL_CHAR)
      : 0);
  return ROOMS.find((room) => room >= need) ?? ROOMS[ROOMS.length - 1]!;
}

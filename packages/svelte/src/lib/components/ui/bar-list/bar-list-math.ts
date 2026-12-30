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

const digits = (text: string) => text.replace(/\P{Nd}/gu, "");

/**
 * The value as its text has it: 0 where `format` prints it as zero, such as the
 * rest of a float sum or 40 cents in whole euros. So "0" has no sign and no bar.
 */
export function settled(value: number, format: (n: number) => string): number {
  if (!Number.isFinite(value)) return value;
  const printed = digits(format(value));
  return printed && printed === digits(format(0)) ? 0 : value;
}

/** The hyphen of a number: at the start, or right before the digits or their currency; never one inside a word. */
const HYPHEN =
  /^(\p{Cf}*)-|([\s\p{Cf}\p{Sc}(])-(?=\p{Cf}*(?:[A-Z]{0,3}\p{Sc}|[A-Z]{3})?\s*\p{Nd})|-(?=\p{Nd})/u;

/** `format(value)` with the true minus: `Intl` writes a hyphen, and so do most formatters. */
export function signed(value: number, format: (n: number) => string): string {
  const n = settled(value, format);
  // `Intl` writes the zero below zero as "-0".
  if (n === 0) return format(0);
  const text = format(n);
  return n < 0 ? text.replace(HYPHEN, `$1$2${MINUS_SIGN}`) : text;
}

/** The widths, in rem, from which a row's figures may stand beside its bar. */
export const ROOMS = [12, 14, 16, 20, 24] as const;
export type Room = (typeof ROOMS)[number];

/** The least width of a bar beside its figures, and the gap between two columns. */
const BAR = 6;
const GAP = 0.75;
/** A character of an amount, as wide as a semibold digit, and of a detail. */
const AMOUNT_CHAR = 0.53;
const DETAIL_CHAR = 0.45;
/** From here on a detail wraps. */
const DETAIL_MOST = 10;

/** Characters of the East Asian scripts, which are as wide as two digits. */
const WIDE =
  /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/g;

/** How long a text is, in digits. */
export const widthOf = (text: string) =>
  text.length + (text.match(WIDE)?.length ?? 0);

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

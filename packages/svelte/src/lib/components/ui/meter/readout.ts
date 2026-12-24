/**
 * The words beside a bar, taken apart so the figure can be strong and the rest
 * quiet. A message puts the figure where its language wants it: it is asked
 * with a marker in the figure's place, and the text is split there.
 */
import { splitMinor } from "../stat-card/split-minor.js";

export interface ReadoutParts {
  /** The words before the figure, with their space. */
  before: string;
  figure: string;
  /** The words after the figure, with their space. */
  after: string;
}

/** A private-use character: no message and no formatter writes it. */
const MARK = "\uE000";

/** The parts of a message around the `figure` it is given; one that says it twice is split at the first. */
export function around(
  figure: string,
  message: (figure: string) => string,
): ReadoutParts {
  const [before = "", ...after] = message(MARK).split(MARK);
  // A message that leaves the figure out is shown as it is.
  if (!after.length) return { before: "", figure: before, after: "" };
  return { before, figure, after: after.join(figure) };
}

/** A text that is all figure. */
export const allFigure = (text: string): ReadoutParts => ({
  before: "",
  figure: text,
  after: "",
});

export const textOf = (parts: ReadoutParts): string =>
  parts.before + parts.figure + parts.after;

/** The decimal separator of `locale`. */
export function decimalOf(locale: string): string {
  return (
    new Intl.NumberFormat(locale)
      .formatToParts(1.5)
      .find((part) => part.type === "decimal")?.value ?? "."
  );
}

/**
 * A figure split into its digits and what may be quieter: a currency in front,
 * the cents and the unit behind. A sign stays with the digits.
 */
export function quieten(
  text: string,
  decimal: string,
): { lead: string; main: string; rest: string } {
  const lead = /^[\p{L}\p{Sc}\s]+(?=[-\u2212+]?\p{Nd})/u.exec(text)?.[0] ?? "";
  const number = text.slice(lead.length);
  const cents = splitMinor(number, decimal);
  if (cents.rest) return { lead, main: cents.main, rest: cents.rest };
  const unit = /(?<=\p{Nd})\P{Nd}+$/u.exec(number)?.[0] ?? "";
  return {
    lead,
    main: number.slice(0, number.length - unit.length),
    rest: unit,
  };
}

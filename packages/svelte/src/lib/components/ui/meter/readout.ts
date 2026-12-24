/**
 * The words beside a bar, taken apart so the figure can be strong and the rest
 * quiet. A message puts the figure where its language wants it: it is asked
 * with a marker in the figure's place, and the text is split there.
 */

/** A long word divides where its language allows, never a few letters off. The prefixed limits are WebKit's. */
export const LONG_WORDS =
  "hyphens-auto [hyphenate-limit-chars:14_5_5] [-webkit-hyphenate-limit-before:5] [-webkit-hyphenate-limit-after:5]";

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

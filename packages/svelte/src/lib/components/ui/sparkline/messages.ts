/**
 * The sparkline family: the sentence that says what the line shows. English
 * defaults; packs come through AuroraContext
 * (`useMessages(sparklineMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";
import { plural } from "../../../locales/plural.js";

/** One point in words: its label, and its value as `format` prints it. */
export interface SparklineSaid {
  label: string;
  value: string;
}

export interface SparklineMessages {
  /** What the line shows, one sentence for the picture. */
  summary: (a: {
    first: SparklineSaid;
    last: SparklineSaid;
    lowest: SparklineSaid;
    highest: SparklineSaid;
  }) => string;
  /** The same for a series with one value. */
  single: (a: SparklineSaid) => string;
  /** The same for a series whose values are all equal. */
  flat: (a: { value: string }) => string;
  /** Read out after the summary when values are missing. The figure comes formatted. */
  missing: (a: { count: number; figure: string }) => string;
  /** Shown in place of the line when there is no value at all. */
  empty: string;
}

const said = ({ label, value }: SparklineSaid) => `${value} (${label})`;

export const sparklineMessagesEn: SparklineMessages = {
  summary: ({ first, last, lowest, highest }) =>
    `From ${said(first)} to ${said(last)}. Lowest ${said(lowest)}, highest ${said(highest)}.`,
  single: (point) => `One value: ${said(point)}.`,
  flat: ({ value }) => `Unchanged at ${value}.`,
  missing: ({ count, figure }) =>
    plural("en", count, {
      one: "1 value is missing.",
      other: `${figure} values are missing.`,
    }),
  empty: "No values yet",
};

/** The sparkline family: its name and English defaults. */
export const sparklineMessages = /* @__PURE__ */ defineFamily(
  "sparkline",
  sparklineMessagesEn,
);

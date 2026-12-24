/**
 * The delta family: how a change is said, in full for a screen reader and in
 * its short form beside the figure. English defaults; packs come through
 * AuroraContext (`useMessages(deltaMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";

/** A change to put into words. The figure comes formatted and without a sign. */
export interface DeltaSaid {
  figure: string;
  /** What it is compared with, in the caller's words ("last year"). */
  period?: string;
  /** Set only where the caller said which direction is better. */
  judgement?: "good" | "bad";
}

export interface DeltaMessages {
  /** Read out for a rise: "12% more than last year". */
  more: (a: DeltaSaid) => string;
  /** Read out for a fall. */
  less: (a: DeltaSaid) => string;
  /** Read out when nothing worth naming changed. */
  unchanged: (a: { period?: string }) => string;
  /** Shown in place of the figure when nothing worth naming changed. */
  same: string;
  /** Shown after `same`: "as last year". */
  as: (a: { period: string }) => string;
  /** Shown after the figure: "vs last year". */
  against: (a: { period: string }) => string;
  /** Shown after the figure in place of `against` when the direction is the good one. */
  better: (a: { period?: string }) => string;
  /** Shown after the figure in place of `against` when it is the other one. */
  worse: (a: { period?: string }) => string;
}

const VERDICT = { good: ", which is better", bad: ", which is worse" };
const verdict = (judgement: DeltaSaid["judgement"]) =>
  judgement ? VERDICT[judgement] : "";

export const deltaMessagesEn: DeltaMessages = {
  more: ({ figure, period = "before", judgement }) =>
    `${figure} more than ${period}${verdict(judgement)}`,
  less: ({ figure, period = "before", judgement }) =>
    `${figure} less than ${period}${verdict(judgement)}`,
  unchanged: ({ period = "before" }) => `about the same as ${period}`,
  same: "about the same",
  as: ({ period }) => `as ${period}`,
  against: ({ period }) => `vs ${period}`,
  better: ({ period }) => (period ? `better than ${period}` : "better"),
  worse: ({ period }) => (period ? `worse than ${period}` : "worse"),
};

/** The delta family: its name and English defaults. */
export const deltaMessages = /* @__PURE__ */ defineFamily(
  "delta",
  deltaMessagesEn,
);

/**
 * The delta family: how a change is said, in full for a screen reader and in
 * its short form beside the figure. English defaults; packs come through
 * AuroraContext (`useMessages(deltaMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";

/** A change to put into words. The figure comes formatted and without a sign. */
export interface DeltaSaid {
  figure: string;
  /**
   * What it is compared with, in the caller's words ("last year"). It follows
   * `than`, `as` and `vs`, so it is a phrase that fits all of them.
   */
  period?: string;
  /** Set only where the caller said which direction is better. */
  judgement?: "good" | "bad";
}

export interface DeltaMessages {
  /** Read out for a rise: "12% more than last year". */
  more: (a: DeltaSaid) => string;
  /** Read out for a fall. */
  less: (a: DeltaSaid) => string;
  /** Read out when the figure stayed; `exact` when nothing changed at all. */
  unchanged: (a: { period?: string; exact: boolean }) => string;
  /** Shown in place of the figure when nothing changed at all. */
  equal: string;
  /** Shown in place of the figure when the change is too small to name. */
  same: string;
  /** Shown after `equal` and `same`: "as last year". */
  as: (a: { period: string }) => string;
  /** Shown right after the figure, its comma included: "+12%, better". */
  verdict: (a: { judgement: "good" | "bad" }) => string;
  /** Shown beside the figure: "vs last year". The `against` prop stands in for it. */
  against: (a: { period: string }) => string;
}

const VERDICT = { good: ", which is better", bad: ", which is worse" };
const verdict = (judgement: DeltaSaid["judgement"]) =>
  judgement ? VERDICT[judgement] : "";
const SHORT = { good: ", better", bad: ", worse" };

export const deltaMessagesEn: DeltaMessages = {
  more: ({ figure, period = "before", judgement }) =>
    `${figure} more than ${period}${verdict(judgement)}`,
  less: ({ figure, period = "before", judgement }) =>
    `${figure} less than ${period}${verdict(judgement)}`,
  unchanged: ({ period = "before", exact }) =>
    `${exact ? "the same" : "about the same"} as ${period}`,
  equal: "the same",
  same: "about the same",
  as: ({ period }) => `as ${period}`,
  verdict: ({ judgement }) => SHORT[judgement],
  against: ({ period }) => `vs ${period}`,
};

/** The delta family: its name and English defaults. */
export const deltaMessages = /* @__PURE__ */ defineFamily(
  "delta",
  deltaMessagesEn,
);

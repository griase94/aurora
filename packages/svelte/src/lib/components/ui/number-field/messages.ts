/**
 * The number family: the names of NumberField's buttons and what it says when
 * a key or a value does not fit. Every number arrives written in the locale,
 * with its unit. English defaults; packs come through AuroraContext.
 */
import { defineFamily } from "../../../locales/types.js";

export interface NumberMessages {
  /** The button that steps up. */
  increase: string;
  /** The button that steps down. */
  decrease: string;
  /** The button that turns the number negative or positive (phone keypads have no minus). */
  toggleSign: string;
  /** A character that no number holds, or digits that are no number (a date). */
  numbersOnly: string;
  /** The value was moved to the nearest one the field takes. */
  adjusted: (value: string) => string;
  /** The value is under the minimum. */
  atLeast: (min: string) => string;
  /** The value is over the maximum. */
  atMost: (max: string) => string;
  /** The value is between two steps. */
  inSteps: (step: string) => string;
}

export const numberMessagesEn: NumberMessages = {
  increase: "Increase",
  decrease: "Decrease",
  toggleSign: "Change sign",
  numbersOnly: "Only numbers fit here.",
  adjusted: (value) => `Set to ${value}, the nearest value allowed.`,
  atLeast: (min) => `At least ${min}.`,
  atMost: (max) => `At most ${max}.`,
  inSteps: (step) => `In steps of ${step}.`,
};

/** The number family: its name and English defaults. */
export const numberMessages = /* @__PURE__ */ defineFamily("number", numberMessagesEn);

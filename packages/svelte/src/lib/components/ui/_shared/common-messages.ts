/**
 * The common family: the plain words several components need and that belong
 * to none of them (close, retry, loading, ...). English defaults; packs come
 * through AuroraContext (`useMessages(commonMessages, () => messages)`).
 *
 * This family is for app code and for components that need these words.
 * Existing components keep their own families until they are moved over, so a
 * word may still exist in both places for now.
 */
import { defineFamily } from "../../../locales/types.js";

export interface CommonMessages {
  /** A control that dismisses what is open. */
  close: string;
  /** A control that leaves without acting. */
  cancel: string;
  /** A control that tries a failed action again. */
  retry: string;
  /** What is announced while content is on its way. */
  loading: string;
  /** What stands for an empty value, spoken where a dash is drawn. */
  noValue: string;
  /** A control that empties a field or a selection. */
  clear: string;
  /** A control that shows more of a list or of its actions. */
  more: string;
  /** A control that returns to the step or page before. */
  back: string;
  /** The tag beside a field that may stay empty. */
  optional: string;
}

export const commonMessagesEn: CommonMessages = {
  close: "Close",
  cancel: "Cancel",
  retry: "Try again",
  loading: "Loading…",
  noValue: "No value",
  clear: "Clear",
  more: "More",
  back: "Back",
  optional: "optional",
};

/** The common family: its name and English defaults. */
export const commonMessages = /* @__PURE__ */ defineFamily("common", commonMessagesEn);

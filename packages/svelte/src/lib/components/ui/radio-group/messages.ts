/**
 * The radioGroup family: the words a RadioGroup says itself.
 * English defaults; packs come through AuroraContext
 * (`useMessages(radioGroupMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";

export interface RadioGroupMessages {
  /** The browser's validation message while a required group has no answer. */
  required: string;
}

export const radioGroupMessagesEn: RadioGroupMessages = {
  required: "Choose one option.",
};

/** The radioGroup family: its name and English defaults. */
export const radioGroupMessages = /* @__PURE__ */ defineFamily(
  "radioGroup",
  radioGroupMessagesEn,
);

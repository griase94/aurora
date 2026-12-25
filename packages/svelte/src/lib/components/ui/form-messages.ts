/**
 * The form family: the submit row's words (FormFooter) and a button's busy and
 * done states. English defaults; packs come through AuroraContext.
 */
import { defineFamily } from "../../locales/types.js";

export interface FormMessages {
  /** The submit button's label when the form names none. */
  submit: string;
  /** The submit button while the form is sent. */
  submitting: string;
  /** Before the list of required fields still empty: "Still missing: Name, IBAN". */
  missing: string;
  /** A button's label for a moment after it finished its job. */
  done: string;
  /** Spoken when the work a pressed button started begins. */
  pending: string;
}

export const formMessagesEn: FormMessages = {
  submit: "Save",
  submitting: "Saving…",
  missing: "Still missing:",
  done: "Saved",
  pending: "Working…",
};

/** The form family: its name and English defaults. */
export const formMessages = /* @__PURE__ */ defineFamily("form", formMessagesEn);

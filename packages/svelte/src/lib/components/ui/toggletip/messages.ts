/**
 * The toggletip family: the words of the info button that opens one.
 * English defaults; packs come through AuroraContext
 * (`useMessages(toggletipMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";

export interface ToggletipMessages {
  /** The info button's accessible name, when the caller names no subject. */
  trigger: string;
}

export const toggletipMessagesEn: ToggletipMessages = {
  trigger: "More information",
};

/** The toggletip family: its name and English defaults. */
export const toggletipMessages = /* @__PURE__ */ defineFamily(
  "toggletip",
  toggletipMessagesEn,
);

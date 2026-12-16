/**
 * The switch family: the state words a Switch shows and speaks.
 * English defaults; packs come through AuroraContext
 * (`useMessages(switchMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";

export interface SwitchMessages {
  /** The state text beside an on switch (`stateLabel`). */
  on: string;
  /** The state text beside an off switch (`stateLabel`). */
  off: string;
  /** Announced once when a save starts (`pending` turns on). */
  pending: string;
}

export const switchMessagesEn: SwitchMessages = {
  on: "On",
  off: "Off",
  pending: "Saving",
};

/** The switch family: its name and English defaults. */
export const switchMessages = /* @__PURE__ */ defineFamily(
  "switch",
  switchMessagesEn,
);

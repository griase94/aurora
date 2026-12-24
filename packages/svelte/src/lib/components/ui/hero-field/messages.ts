/**
 * The sign-caption family: the line under a signed amount that says how it
 * is booked. English defaults; packs come through AuroraContext.
 */
import { defineFamily } from "../../../locales/types.js";

import type { SignCaptionType } from "./SignCaption.svelte";

export interface SignCaptionMessages {
  /**
   * The caption in three parts [before, kind, after]; with `indicator="dot"`
   * the component sets the kind in bold: "Booked as | expense | with a minus."
   */
  caption: (a: { type: SignCaptionType; sign: "minus" | "plus" }) => readonly [string, string, string];
}

const KIND_EN: Record<SignCaptionType, string> = {
  ausgabe: "an expense",
  einnahme: "income",
  spende: "a donation",
};

export const signCaptionMessagesEn: SignCaptionMessages = {
  caption: ({ type, sign }) => ["Booked as ", KIND_EN[type], ` with a ${sign}.`],
};

/** The sign-caption family: its name and English defaults. */
export const signCaptionMessages = /* @__PURE__ */ defineFamily("signCaption", signCaptionMessagesEn);

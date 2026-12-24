/**
 * The sign-caption family: the line under a signed amount that says how it
 * is booked. English defaults; packs come through AuroraContext.
 */
import { defineFamily } from "../../../locales/types.js";

import type { SignCaptionDirection, SignCaptionType } from "./direction.js";

export interface SignCaptionMessages {
  /**
   * The caption in three parts [before, kind, after]; with `indicator="dot"`
   * the component sets the kind in bold: "Booked as | expense | with a minus."
   */
  caption: (a: {
    direction: SignCaptionDirection;
    /** @deprecated Use `direction`. */
    type: SignCaptionType;
    sign: "minus" | "plus";
  }) => readonly [string, string, string];
}

const KIND_EN: Record<SignCaptionDirection, string> = {
  out: "an expense",
  in: "income",
  gift: "a donation",
};

export const signCaptionMessagesEn: SignCaptionMessages = {
  caption: ({ direction, sign }) => ["Booked as ", KIND_EN[direction], ` with a ${sign}.`],
};

/** The sign-caption family: its name and English defaults. */
export const signCaptionMessages = /* @__PURE__ */ defineFamily("signCaption", signCaptionMessagesEn);

/**
 * The copy family: CopyField's names and what its announcer says. English
 * defaults; packs come through AuroraContext.
 */
import { defineFamily } from "../../../locales/types.js";

export interface CopyMessages {
  /** The button's accessible name: "Copy IBAN". */
  copy: (label: string) => string;
  /** The disabled button's accessible name, when there is no value. */
  nothingToCopy: (label: string) => string;
  /** The confirmation that flashes on the button. */
  copied: string;
  /** What the polite region says after a copy: "IBAN copied". */
  copiedAnnounce: (label: string) => string;
}

export const copyMessagesEn: CopyMessages = {
  copy: (label) => `Copy ${label}`,
  nothingToCopy: (label) => `${label} – nothing to copy`,
  copied: "Copied",
  copiedAnnounce: (label) => `${label} copied`,
};

/** The copy family: its name and English defaults. */
export const copyMessages = /* @__PURE__ */ defineFamily("copy", copyMessagesEn);

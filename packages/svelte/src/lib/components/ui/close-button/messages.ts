/**
 * The overlay family: the words every dismissable surface shares (dialogs,
 * sheets, toasts, the close glyph). English defaults; packs come through
 * AuroraContext (`useMessages(overlayMessages, () => messages)`).
 */
import { defineFamily } from "../../../locales/types.js";

export interface OverlayMessages {
  /** The close glyph's accessible name and a dialog's close button. */
  close: string;
  /** The button that leaves a dialog without acting. */
  cancel: string;
  /** Announced once when a dialog that is still working refuses to close. */
  pendingRefuse: string;
}

export const overlayMessagesEn: OverlayMessages = {
  close: "Close",
  cancel: "Cancel",
  pendingRefuse: "Still working. This closes when it is done.",
};

/** The overlay family: its name and English defaults. */
export const overlayMessages = /* @__PURE__ */ defineFamily("overlay", overlayMessagesEn);

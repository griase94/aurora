/**
 * The overlay family: the words every dismissable surface shares (dialogs,
 * sheets, toasts, the close glyph). English defaults; packs come through
 * AuroraContext (`useMessages(overlayMessages, () => messages)`).
 */
import { defineFamily, type MessagePack } from "../../../locales/types.js";
import type { CommonMessages } from "../_shared/common-messages.js";

export interface OverlayMessages {
  /**
   * The close glyph's accessible name and a dialog's close button.
   *
   * @deprecated since 0.13, remove in 0.14: use `common.close`. Until then a
   * value given here (a pack or a `messages` prop) still wins over it.
   */
  close: string;
  /** The button that leaves a dialog without acting. */
  cancel: string;
  /** Announced once when a dialog that is still working refuses to close. */
  pendingRefuse: string;
  /** The grabber's tooltip on a surface docked to the bottom edge (the grabber itself is hidden from assistive technology). */
  dragHandle: string;
}

export const overlayMessagesEn: OverlayMessages = {
  close: "Close",
  cancel: "Cancel",
  pendingRefuse: "Still working. This closes when it is done.",
  dragHandle: "Drag down to close",
};

/** The overlay family: its name and English defaults. */
export const overlayMessages = /* @__PURE__ */ defineFamily("overlay", overlayMessagesEn);

/**
 * The close word: the deprecated `overlay.close` where an instance or a pack
 * still gives one, else `common.close`.
 */
export function closeWordOf(
  own: Partial<OverlayMessages> | null | undefined,
  pack: MessagePack,
  common: CommonMessages,
): string {
  return own?.close ?? pack.overlay?.close ?? common.close;
}

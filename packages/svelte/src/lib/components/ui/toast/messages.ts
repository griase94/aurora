/**
 * The toast family: the toast region's names and the undo snack's words.
 * English defaults; packs come through AuroraContext.
 *
 * A toast is often raised from code that runs outside any component (an
 * action's result handler), where no context can be read. The mounted
 * `<Toaster>` lends its resolved words to such code: `currentToastMessages()`.
 */
import { defineFamily } from "../../../locales/types.js";

export interface ToastMessages {
  /**
   * The region's accessible name. svelte-sonner appends its hotkey ("alt+T"),
   * so the label ends where the key reads on: "Notifications, pause with alt+T".
   */
  region: string;
  /** Each toast's close button. */
  close: string;
  /** The undo snack's action. */
  undo: string;
  /** What a failed undo says when the server gives no reason. */
  undoFailed: string;
}

export const toastMessagesEn: ToastMessages = {
  region: "Notifications, pause with",
  close: "Close",
  undo: "Undo",
  undoFailed: "Couldn’t undo that. Reload the page and check the entry.",
};

/** The toast family: its name and English defaults. */
export const toastMessages = /* @__PURE__ */ defineFamily("toast", toastMessagesEn);

let lent: (() => ToastMessages) | null = null;

/**
 * Called by the mounted `<Toaster>` (in the browser only, never on the
 * server): code without a component context reads its words through
 * `currentToastMessages()`. Returns the release for unmount.
 */
export function lendToastMessages(read: () => ToastMessages): () => void {
  lent = read;
  return () => {
    if (lent === read) lent = null;
  };
}

/** The words of the mounted Toaster, or the English defaults. */
export function currentToastMessages(): ToastMessages {
  return lent?.() ?? toastMessagesEn;
}

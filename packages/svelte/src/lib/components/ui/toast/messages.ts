/**
 * The toast family: the toast region's names and the undo toast's words.
 * English defaults; packs come through AuroraContext.
 *
 * `toast()` and `undoToast()` run outside any component (an action's result
 * handler), where no context can be read, so they queue data only. The
 * mounted `<Toaster>` resolves these words at render time (`words.svelte.ts`).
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
  /** The undo toast's action. */
  undo: string;
  /** What an undo toast says once the revert worked. */
  undone: string;
  /** What a failed undo says when the server gives no reason. */
  undoFailed: string;
}

export const toastMessagesEn: ToastMessages = {
  region: "Notifications, pause with",
  close: "Close",
  undo: "Undo",
  undone: "Undone",
  undoFailed: "Couldn’t undo that. Reload the page and check the entry.",
};

/** The toast family: its name and English defaults. */
export const toastMessages = /* @__PURE__ */ defineFamily("toast", toastMessagesEn);

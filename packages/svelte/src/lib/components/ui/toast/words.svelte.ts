/**
 * The words of the mounted Toaster, readable outside any component. A toast
 * renders its Undo label, "Undone" and the failure text through these at
 * render time, so a locale switch relabels a toast that is already shown.
 * Reactive: a toast drawn before the Toaster lends its words (the Toaster
 * renders queued toasts in its first pass) relabels once it does.
 */
import { toastMessagesEn, type ToastMessages } from "./messages.js";

let lent = $state.raw<{ read: () => ToastMessages } | null>(null);

/**
 * Called by the mounted `<Toaster>` (in the browser only): returns the
 * release for unmount.
 */
export function lendToastMessages(read: () => ToastMessages): () => void {
  const holder = { read };
  lent = holder;
  return () => {
    if (lent === holder) lent = null;
  };
}

/** The words of the mounted Toaster, or the English defaults. */
export function currentToastMessages(): ToastMessages {
  return lent?.read() ?? toastMessagesEn;
}

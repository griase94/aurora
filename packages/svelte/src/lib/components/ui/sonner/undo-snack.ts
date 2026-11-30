/**
 * UndoSnack — an undo toast (a shared primitive).
 *
 * Extends the existing sonner Toaster rather than duplicating it: an 8-second
 * toast carrying a "Rückgängig" action. The pattern is optimistic — the caller
 * applies the change immediately, then shows the snack; `onUndo` reverts it,
 * `onExpire` runs once the window closes without an undo (commit / no-op).
 *
 * An undo that talks to the server returns its outcome from `onUndo`, and the
 * snack reports THAT: `undoneMessage` on success, the server's reason (or
 * `undoFailedMessage`) as an error otherwise. The undos that awaited a fetch
 * and then toasted success regardless told the admin „wiederhergestellt"
 * while the member stayed ausgetragen (audit C04).
 */
import { toast } from "svelte-sonner";
import { currentToastMessages, toastMessagesEn } from "./messages.js";

/**
 * What a revert reports: it worked, or it did not and why. The app's form
 * actions return this shape (the reference app's form-action outcome),
 * so their outcome passes straight through; core declares it itself rather
 * than reaching into the app.
 */
export type UndoOutcome = { ok: true } | { ok: false; error?: string };

/** Default undo window (ms). */
export const UNDO_DURATION = 8000;

/**
 * What a failed undo says in English when the server gives no reason: what happened and what to do, in the active voice. The words in
 * effect come from the toast family (`currentToastMessages().undoFailed`).
 *
 * @deprecated since 0.1, remove in 0.2: use `toastMessagesEn.undoFailed`.
 */
export const UNDO_FAILED_MESSAGE = toastMessagesEn.undoFailed;

export interface UndoSnackOptions {
  /**
   * Revert the optimistic change. Return the outcome when the revert can
   * fail; returning nothing leaves the reporting to the caller.
   */
  onUndo: () => void | UndoOutcome | Promise<void | UndoOutcome>;
  /** Shown once a returned outcome says the revert worked. */
  undoneMessage?: string;
  /** Shown when the revert failed and the server gave no reason. */
  undoFailedMessage?: string;
  /** Runs once the window closes without an undo (auto-close or dismiss). */
  onExpire?: () => void;
  /** Secondary line under the message. */
  description?: string;
  /** Undo window in ms (default 8000). */
  duration?: number;
  /** Action label (default "Rückgängig"). */
  actionLabel?: string;
  /**
   * How the remaining undo window shows (feedback family).
   *  - `none` (default): no visual timer, today's toast.
   *  - `meter`: a 2px edge along the toast's bottom drains over the window.
   *    It pauses exactly when sonner's own timer pauses (pointer over or
   *    pressed on the stack) and is hidden under reduced motion; the window
   *    itself is unchanged either way.
   */
  countdown?: UndoCountdown;
}

export type UndoCountdown = "none" | "meter";

/** Class the Toaster's stylesheet keys the meter on (see sonner.svelte). */
export const UNDO_METER_CLASS = "toast-undo-meter";

/**
 * Show an undo snackbar. Returns the toast id. `onUndo` and `onExpire` are
 * mutually exclusive and each fire at most once.
 */
export function undoToast(
  message: string,
  {
    onUndo,
    onExpire,
    description,
    duration = UNDO_DURATION,
    actionLabel = currentToastMessages().undo,
    countdown = "none",
    undoneMessage,
    undoFailedMessage = currentToastMessages().undoFailed,
  }: UndoSnackOptions,
): string | number {
  let settled = false;
  const meter = countdown === "meter";
  const report = (outcome: void | UndoOutcome) => {
    if (!outcome) return;
    if (!outcome.ok) toast.error(outcome.error ?? undoFailedMessage);
    else if (undoneMessage) toast.info(undoneMessage);
  };
  const id: string | number = toast(message, {
    description,
    duration,
    // The meter is drawn by the toast's own background (no extra DOM), so a
    // default undo toast carries neither the class nor the variable. The
    // leading `;` is load-bearing: svelte-sonner 1.1.1 joins its styles as
    // `${restProps.style} ${toast.style}`, which starts with the word
    // "undefined" when the Toaster passes none, and that would swallow the
    // first declaration.
    ...(meter ? { class: UNDO_METER_CLASS, style: `;--undo-ms: ${duration}ms;` } : {}),
    action: {
      label: actionLabel,
      onClick: () => {
        if (settled) return;
        settled = true;
        // Called synchronously; a thrown or rejected revert is a failure too.
        let reverted: ReturnType<UndoSnackOptions["onUndo"]>;
        try {
          reverted = onUndo();
        } catch {
          reverted = { ok: false };
        }
        Promise.resolve(reverted).then(report, () => report({ ok: false }));
        toast.dismiss(id);
      },
    },
    onAutoClose: () => {
      if (settled) return;
      settled = true;
      onExpire?.();
    },
    onDismiss: () => {
      if (settled) return;
      settled = true;
      onExpire?.();
    },
  });
  return id;
}

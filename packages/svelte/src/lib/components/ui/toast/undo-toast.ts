/**
 * The undo toast. Optimistic: the caller applies the change at once, then
 * raises the toast; `onUndo` reverts it, `onExpire` runs once the window
 * closes without an undo (commit or nothing). The two exclude each other and
 * each fire at most once.
 *
 * The toast reports what really happened: an `onUndo` that returns an
 * outcome turns the same toast into "Undone" on success, or into a critical
 * toast with the server's reason (or the Toaster's failure text) that stays
 * until closed. An `onUndo` that returns nothing leaves the reporting to the
 * caller and the toast closes.
 *
 * Every word ("Undo", "Undone", the failure text) is resolved by the mounted
 * Toaster at render time, unless the call passes its own in `messages`.
 */
import { DEV } from "esm-env";
import { toast as sonner } from "svelte-sonner";
import { announce } from "../../../a11y/announce.js";
import { withProps } from "./bind.js";
import type { ToastMessages } from "./messages.js";
import { deliver, nextToastId, TOAST_DURATION } from "./toast.js";
import ToastAction from "./ToastAction.svelte";
import ToastWord from "./ToastWord.svelte";
import { currentToastMessages } from "./words.svelte.js";

/** What a revert reports: it worked, or it did not and why. */
export type UndoOutcome = { ok: true } | { ok: false; error?: string };

/** Default undo window (ms). */
export const UNDO_DURATION = 8000;

/** Class the Toaster's stylesheet keys the undo meter on. */
export const UNDO_METER_CLASS = "toast-undo-meter";

export interface UndoToastOptions {
  /**
   * Revert the optimistic change. Return the outcome when the revert can
   * fail; returning nothing leaves the reporting to the caller.
   */
  onUndo: () => void | UndoOutcome | Promise<void | UndoOutcome>;
  /** Runs once the window closes without an undo (timeout, close or swipe). */
  onExpire?: () => void;
  /** The second line: what was changed. */
  description?: string;
  /** The undo window in ms; default 8000. Pauses on hover, on focus and while the page is hidden. */
  duration?: number;
  /**
   * How the remaining window shows: `none` (default), or `meter`, a 2 px
   * edge along the toast's bottom that drains over the window and pauses
   * with it (hidden under reduced motion).
   */
  countdown?: "none" | "meter";
  /** Per-call word overrides, as plain strings the caller already resolved. */
  messages?: Partial<Pick<ToastMessages, "undo" | "undone" | "undoFailed">>;
  /** @deprecated since 0.16, remove in 0.17: use `messages.undo`. */
  actionLabel?: string;
  /** @deprecated since 0.16, remove in 0.17: use `messages.undone`. */
  undoneMessage?: string;
  /** @deprecated since 0.16, remove in 0.17: use `messages.undoFailed`. */
  undoFailedMessage?: string;
}

const NONE = { onAutoClose: () => {}, onDismiss: () => {} };

const DEPRECATED_WORDS = {
  actionLabel: "messages.undo",
  undoneMessage: "messages.undone",
  undoFailedMessage: "messages.undoFailed",
} as const;
const warnedWords = new Set<string>();

/** One dev warning per deprecated word option an app still passes. */
function warnDeprecatedWords(options: UndoToastOptions): void {
  if (!DEV) return;
  for (const [name, instead] of Object.entries(DEPRECATED_WORDS)) {
    if (options[name as keyof typeof DEPRECATED_WORDS] === undefined || warnedWords.has(name)) continue;
    warnedWords.add(name);
    console.warn(`Aurora: undoToast \`${name}\` is deprecated (remove in 0.17): use \`${instead}\`.`);
  }
}

/**
 * Raise an undo toast. Returns the toast's id.
 */
export function undoToast(message: string, options: UndoToastOptions): string {
  const { onUndo, onExpire, description, duration = UNDO_DURATION, countdown = "none" } = options;
  warnDeprecatedWords(options);
  const words = {
    undo: options.messages?.undo ?? options.actionLabel,
    undone: options.messages?.undone ?? options.undoneMessage,
    undoFailed: options.messages?.undoFailed ?? options.undoFailedMessage,
  };
  const id = nextToastId();
  let settled = false;
  const meter = countdown === "meter";

  const expire = () => {
    if (settled) return;
    settled = true;
    onExpire?.();
  };

  const report = (outcome: void | UndoOutcome) => {
    if (!outcome) {
      deliver(() => sonner.dismiss(id));
      return;
    }
    if (outcome.ok) {
      announce(words.undone ?? currentToastMessages().undone);
      deliver(() =>
        sonner.success(withProps(ToastWord, { word: "undone", text: words.undone }), {
          id,
          description,
          duration: TOAST_DURATION.success,
          ...NONE,
        }),
      );
      return;
    }
    const text = outcome.error ?? words.undoFailed;
    deliver(() =>
      sonner.error(withProps(ToastWord, { word: "undoFailed", text }), {
        id,
        description,
        duration: TOAST_DURATION.critical,
        important: true,
        ...NONE,
      }),
    );
    announce(text ?? currentToastMessages().undoFailed, { politeness: "assertive" });
  };

  const undo = () => {
    if (settled) return;
    settled = true;
    // Called synchronously; a thrown or rejected revert is a failure too.
    let reverted: ReturnType<UndoToastOptions["onUndo"]>;
    try {
      reverted = onUndo();
    } catch {
      reverted = { ok: false };
    }
    // The toast stays while the revert runs, without its action and meter.
    deliver(() =>
      sonner(message, {
        id,
        description,
        duration: Number.POSITIVE_INFINITY,
        action: undefined,
        class: "",
        style: ";",
        ...NONE,
      }),
    );
    Promise.resolve(reverted).then(report, () => report({ ok: false }));
  };

  const first = {
    id,
    description,
    duration,
    // The meter is drawn by the toast's own background (no extra DOM). The
    // leading `;` is load-bearing: svelte-sonner 1.1.1 joins its styles as
    // `${restProps.style} ${toast.style}`, which starts with the word
    // "undefined" when the Toaster passes none, and that would swallow the
    // first declaration.
    ...(meter ? { class: UNDO_METER_CLASS, style: `;--undo-ms: ${duration}ms;` } : {}),
    action: withProps(ToastAction, { word: "undo", label: words.undo, onpress: undo }),
    onAutoClose: expire,
    onDismiss: expire,
  };
  deliver(() => sonner(message, first));
  announce(description ? `${message}. ${description}` : message);
  return id;
}

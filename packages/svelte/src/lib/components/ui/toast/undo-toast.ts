/**
 * The undo toast. Optimistic: the caller applies the change at once, then
 * raises the toast; `onUndo` reverts it, `onExpire` runs once the window
 * closes without an undo (commit or nothing). The two exclude each other and
 * each fire at most once.
 *
 * The toast reports what really happened: an `onUndo` that returns an
 * outcome turns the same toast into "Undone" on success, or into a critical
 * toast with the server's reason (or the Toaster's failure text). Both then
 * stay as long as the app's lifetime for their tone says (critical: until
 * closed, unless the app sets another). An `onUndo` that returns nothing
 * leaves the reporting to the caller and the toast closes.
 *
 * Every word ("Undo", "Undone", the failure text) is resolved by the mounted
 * Toaster at render time, unless the call passes its own in `messages`.
 */
import { DEV } from "esm-env";
import { toast as sonner } from "svelte-sonner";
import { withProps } from "./bind.js";
import { leave } from "./leave.js";
import type { ToastMessages } from "./messages.js";
import { currentToastLifetimes, lifetimeMs, resolveToastLifetime, type ToastLifetime } from "./lifetime.js";
import { TOAST_SHORT_MS } from "./timing.js";
import { deliver, nextToastId } from "./toast.js";
import ToastAction from "./ToastAction.svelte";
import ToastWord from "./ToastWord.svelte";

/** What a revert reports: it worked, or it did not and why. */
export type UndoOutcome = { ok: true } | { ok: false; error?: string };

/** The undo window (ms) when the call names none: at least this, longer where the app's `short` is. */
export const UNDO_DURATION = TOAST_SHORT_MS;

/**
 * The window where the app's `short` has no end: ten times the default, the
 * extension WCAG 2.2.1 asks for. `onExpire` commits when the window closes,
 * so it always closes.
 */
export const UNDO_LONGEST_DEFAULT = 10 * UNDO_DURATION;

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
  /**
   * The undo window: `short`, `long` or ms. Default: the app's `short`, but
   * never under 8000 ms, and 80000 ms where the app's `short` has no end.
   * Pauses on hover, on focus and while the page is hidden.
   */
  duration?: Exclude<ToastLifetime, "off">;
  /**
   * How the remaining window shows: `none` (default), or `meter`, a 2 px
   * edge along the toast's bottom that drains over the window and pauses
   * with it (hidden under reduced motion).
   */
  countdown?: "none" | "meter";
  /** Per-call word overrides, as plain strings the caller already resolved. */
  messages?: Partial<Pick<ToastMessages, "undo" | "undone" | "undoFailed">>;
  /** @deprecated Use `messages.undo`. */
  actionLabel?: string;
  /** @deprecated Use `messages.undone`. */
  undoneMessage?: string;
  /** @deprecated Use `messages.undoFailed`. */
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
    console.warn(`Aurora: undoToast \`${name}\` is deprecated: use \`${instead}\`.`);
  }
}

/**
 * Raise an undo toast. Returns the toast's id.
 */
export function undoToast(message: string, options: UndoToastOptions): string {
  const { onUndo, onExpire, description, duration, countdown = "none" } = options;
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
      deliver(() => leave(id));
      return;
    }
    if (outcome.ok) {
      deliver(() =>
        sonner.success(withProps(ToastWord, { word: "undone", text: words.undone }), {
          id,
          description,
          duration: resolveToastLifetime("success", {}, currentToastLifetimes()),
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
        duration: resolveToastLifetime("critical", {}, currentToastLifetimes()),
        important: true,
        ...NONE,
      }),
    );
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

  const first = (ms: number) => ({
    id,
    description,
    duration: ms,
    // The meter is drawn by the toast's own background (no extra DOM). The
    // leading `;` is load-bearing: svelte-sonner 1.1.1 joins its styles as
    // `${restProps.style} ${toast.style}`, which starts with the word
    // "undefined" when the Toaster passes none, and that would swallow the
    // first declaration.
    // A window without an end has nothing to drain.
    ...(meter && ms !== Number.POSITIVE_INFINITY
      ? { class: UNDO_METER_CLASS, style: `;--undo-ms: ${ms}ms;` }
      : {}),
    action: withProps(ToastAction, { word: "undo", label: words.undo, onpress: undo }),
    onAutoClose: expire,
    onDismiss: expire,
  });
  deliver(() => {
    const app = currentToastLifetimes();
    // A reader who asked for more time gets it here too; an app's brisk `short` takes none away.
    const short = lifetimeMs("short", app) ?? UNDO_DURATION;
    const ms =
      lifetimeMs(duration, app) ??
      (short === Number.POSITIVE_INFINITY ? UNDO_LONGEST_DEFAULT : Math.max(UNDO_DURATION, short));
    sonner(message, first(ms));
  });
  return id;
}

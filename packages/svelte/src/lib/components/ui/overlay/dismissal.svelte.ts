/**
 * The dismissal of a modal Content (Dialog, Sheet): one open cycle in which
 * the first reason wins, and one guard every gesture goes through (Esc, the
 * X, the scrim, a drag, Back). Internal: the entry does not export it.
 *
 * The guard refuses while the surface is not `dismissible` (silently), while
 * it is `pending` (the refuse motion, announced once per cycle), and when a
 * controlled `open` stays true after the close (the motion only: nothing is
 * in flight). A refused cycle stays open: its history entry is kept, Back is
 * armed again and the next attempt reports `onDismiss` again.
 */
import { untrack } from "svelte";
import type { AuroraRouter } from "../_shared/aurora-router.js";
import { createOverlayBack, type OverlayBackProps } from "./back.svelte.js";
import type { OverlayDismissDetails, OverlayDismissReason } from "./types.js";

/** The open state the dismissal writes: the Root's context. */
export interface DismissalRoot {
  readonly open: boolean;
  setOpen(open: boolean): void;
  /** The funnel the Close parts call; the dismissal sets it. */
  attempt: (reason: OverlayDismissReason) => boolean;
}

export interface DismissalOptions extends OverlayBackProps {
  /** The Root above; without one the guard only reports. */
  root: DismissalRoot | undefined;
  /** Whether the surface is open. */
  open: () => boolean;
  dismissible: () => boolean;
  pending: () => boolean;
  /** Report the dismissal: once per cycle, and again after a refused close. */
  onDismiss: (details: OverlayDismissDetails) => void;
  /** Say that the pending surface refuses. */
  announce: () => void;
  /** The router the history entry goes through; `closeOnBack` and `historyEntry` are read once. */
  router: AuroraRouter;
  /**
   * The caller closes over a history entry of its own, which lands later: an
   * `open` still true after the close plays no refuse motion.
   */
  closesLater?: boolean;
}

export interface Dismissal {
  /** The refuse motion is playing. Reactive. */
  readonly refused: boolean;
  /** Ask to dismiss for `reason`; false when refused (cancel the gesture then). */
  attempt(reason: OverlayDismissReason): boolean;
  /** Refuse as `pending` does: the motion, and the announcement once per cycle. */
  refuse(): void;
  /** Arm Back again after the caller prevented an Esc. */
  rearm(): void;
}

/** How long `refused` stays set (ms); the motion is shorter. */
const REFUSED_MS = 400;

/** Create the dismissal of one Content. Call during component initialisation. */
export function createDismissal(options: DismissalOptions): Dismissal {
  const { root, router, closeOnBack, historyEntry, closesLater = false } = options;
  let reported = false;
  let announced = false;
  let refused = $state(false);
  let refusedTimer: ReturnType<typeof setTimeout> | undefined;

  function playRefusal(): void {
    refused = false;
    clearTimeout(refusedTimer);
    requestAnimationFrame(() => {
      refused = true;
      refusedTimer = setTimeout(() => (refused = false), REFUSED_MS);
    });
  }

  function refuse(): void {
    playRefusal();
    if (announced) return;
    announced = true;
    options.announce();
  }

  /**
   * Close here, not in the primitive: a controlled `open` that keeps the
   * surface then refuses before Back pops, and the primitive finds the
   * surface closed and fires no second `onOpenChange(false)`.
   */
  function guard(reason: OverlayDismissReason): boolean {
    if (!options.dismissible()) return false;
    if (options.pending()) {
      refuse();
      return false;
    }
    if (!reported) {
      reported = true;
      options.onDismiss({ reason });
    }
    if (!root) return true;
    root.setOpen(false);
    if (!root.open) return true;
    reported = false;
    if (!closesLater) playRefusal();
    return false;
  }

  const back = createOverlayBack({
    router,
    closeOnBack,
    historyEntry,
    onDismiss: ({ reason }) => guard(reason),
    onRestore: () => root?.setOpen(true),
  });

  function attempt(reason: OverlayDismissReason): boolean {
    if (reported) return true;
    if (!back.open) return guard(reason);
    back.dismiss(reason);
    return reported;
  }
  if (root) root.attempt = attempt;

  $effect(() => {
    if (!options.open()) return;
    untrack(() => {
      reported = false;
      announced = false;
      back.start();
    });
    return () => back.end();
  });
  $effect(() => () => {
    back.destroy();
    clearTimeout(refusedTimer);
  });
  // The history entry came back on mount (a reload): reopen. Read once, on
  // mount only: after a close the entry is still current until the
  // controller's own `history.back()` lands, and must not reopen it.
  $effect(() => {
    untrack(() => {
      if (!options.open() && back.restored()) root?.setOpen(true);
    });
  });

  return {
    get refused() {
      return refused;
    },
    attempt,
    refuse,
    rearm: () => back.rearm(),
  };
}

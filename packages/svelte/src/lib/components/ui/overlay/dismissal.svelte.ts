/**
 * The dismissal of a modal Content (Dialog, Sheet): one open cycle in which
 * the first reason wins, and one guard every gesture goes through (Esc, the
 * X, the scrim, a drag, Back). Internal: the entry does not export it.
 *
 * The guard refuses while the surface is not `dismissible` (silently), while
 * it is `pending` (the refuse motion, announced once per cycle), and when a
 * controlled `open` stays true after the close (the motion only: nothing is
 * in flight; a close through the caller's own history entry gets a moment to
 * land first). A refused cycle stays open: its history entry is kept, Back is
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
/**
 * How long (ms) a close may take to land when `open` is a history entry of the
 * caller's (its setter calls `history.back()`) before it counts as refused.
 */
const ROUTED_CLOSE_MS = 150;

/** Create the dismissal of one Content. Call during component initialisation. */
export function createDismissal(options: DismissalOptions): Dismissal {
  const { root, router, closeOnBack, historyEntry } = options;
  let reported = false;
  let announced = false;
  let refused = $state(false);
  let refusedFrame = 0;
  let refusedTimer: ReturnType<typeof setTimeout> | undefined;
  /** Runs while a routed close may still land. */
  let landing: ReturnType<typeof setTimeout> | undefined;

  function clearRefusal(): void {
    refused = false;
    cancelAnimationFrame(refusedFrame);
    clearTimeout(refusedTimer);
  }

  function playRefusal(): void {
    clearRefusal();
    refusedFrame = requestAnimationFrame(() => {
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
    // Asked already, and the answer is still under way: a second ask would
    // go Back twice.
    if (!options.dismissible() || landing !== undefined) return false;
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
    if (!historyEntry && router.hasShallowEntry())
      landing = setTimeout(() => {
        landing = undefined;
        if (options.open()) playRefusal();
      }, ROUTED_CLOSE_MS);
    else playRefusal();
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
    // Closed already (the exit is playing) or dismissed: nothing to ask.
    if (reported || !options.open()) return true;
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
    return () => {
      // Nothing shakes during the exit.
      clearTimeout(landing);
      landing = undefined;
      clearRefusal();
      back.end();
    };
  });
  $effect(() => () => back.destroy());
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

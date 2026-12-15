/**
 * Back for modal surfaces. On a phone a modal covers the screen, so the
 * platform Back must close it.
 *
 * - `closeOnBack` (default true): a `CloseWatcher` while the surface is open,
 *   where the API exists (Chromium, so the Android browsers with a system
 *   Back). Elsewhere it does nothing, by decision: a history entry per modal
 *   would rewrite the app's history for every confirm.
 * - `historyEntry`: the surface owns a shallow history entry under that key,
 *   through the Aurora router, and Back closes it in every browser. With it
 *   set no CloseWatcher is created (Back has one handler).
 *
 * Mixed in a nested stack, Back has one handler too: while a surface higher
 * up owns a history entry, the surfaces below it hold no armed CloseWatcher
 * (Chromium would hand Back to the lowest watcher first). They re-arm when
 * that surface closes.
 *
 * Dismissal is idempotent per open cycle: the first reason wins, so Esc, a
 * drag and Back arriving together dismiss once and pop history once.
 */
import type { AuroraRouter } from "../_shared/aurora-router.js";
import type { OverlayDismissDetails, OverlayDismissReason } from "./types.js";

/** The two Back props every modal Content forwards. */
export interface OverlayBackProps {
  /** The platform Back closes this surface (reason `back`). Default `true`. */
  closeOnBack?: boolean;
  /**
   * Own a shallow history entry under this key: opening pushes it, Back
   * closes the surface, a dismissal pops it once, forward reopens it. Off by
   * default; works in every browser.
   */
  historyEntry?: string;
}

export interface OverlayBackOptions extends OverlayBackProps {
  /** The router the history entry goes through (the Aurora context's). */
  router: AuroraRouter;
  /**
   * Asked once per open cycle, with the first reason. Return `false` to
   * refuse (a pending surface, a controlled `open` that stays true): the
   * cycle stays open and Back is re-armed.
   */
  onDismiss: (details: OverlayDismissDetails) => boolean | void;
  /** The history entry came back while closed (Forward, a reload): reopen. */
  onRestore?: () => void;
}

export interface OverlayBack {
  /** Whether an open cycle is running. */
  readonly open: boolean;
  /** Start an open cycle: arm the watcher or push the history entry. */
  start(): void;
  /**
   * Dismiss for `reason`, once per open cycle. Returns true when this call
   * dismissed; false when the cycle was not open, already dismissed, or the
   * dismissal was refused.
   */
  dismiss(reason: OverlayDismissReason): boolean;
  /** Re-arm Back after a refused or prevented close (a prevented Esc). */
  rearm(): void;
  /** End the cycle without a dismissal (the caller closed it): disarm and pop. */
  end(): void;
  /** Whether the router's current entry carries this surface's key (restore on mount). */
  restored(): boolean;
  /** Stop listening for good. */
  destroy(): void;
}

interface CloseWatcherLike {
  onclose: ((event: Event) => void) | null;
  destroy(): void;
}
type CloseWatcherCtor = new () => CloseWatcherLike;

function closeWatcher(): CloseWatcherCtor | undefined {
  return (globalThis as { CloseWatcher?: CloseWatcherCtor }).CloseWatcher;
}

/** One running open cycle, in the order the cycles started (bottom first). */
interface Cycle {
  /** The surface owns a history entry. */
  readonly history: boolean;
  /**
   * Arm or disarm for the cycles above; `reorder` re-creates an armed
   * watcher, so watchers stay in stack order. Returns whether a later cycle
   * must re-create its own.
   */
  sync(reorder: boolean): boolean;
}
const cycles: Cycle[] = [];

/** Whether a cycle above `cycle` owns a history entry. */
function historyAbove(cycle: Cycle): boolean {
  const i = cycles.indexOf(cycle);
  return i >= 0 && cycles.slice(i + 1).some((c) => c.history);
}
function syncCycles(): void {
  let reorder = false;
  for (const c of [...cycles]) reorder = c.sync(reorder);
}

/** Create the Back controller of one surface. */
export function createOverlayBack(options: OverlayBackOptions): OverlayBack {
  const { router, historyEntry: key, closeOnBack = true } = options;
  let open = false;
  let dismissed = false;
  let watcher: CloseWatcherLike | null = null;
  /** The router's history index of the entry we pushed; null when none. */
  let pushedIndex: number | null = null;
  let pushed = false;
  /**
   * A dismissal called `history.back()`, which lands later (popstate). Until
   * it does the router still shows our entry: it is not ours to adopt or
   * restore.
   */
  let popping = false;

  const present = () => !!key && router.state[key] === true;
  const ours = () => !popping && present();

  const cycle: Cycle = {
    history: !!key,
    sync(reorder) {
      if (historyAbove(cycle)) {
        disarm();
        return reorder;
      }
      if (!open || dismissed || (watcher && !reorder)) return reorder;
      return arm() || reorder;
    },
  };

  /** Arm a fresh watcher; true when one was created. */
  function arm(): boolean {
    if (key || !closeOnBack || historyAbove(cycle)) return false;
    const Ctor = closeWatcher();
    if (!Ctor) return false;
    disarm();
    const w = new Ctor();
    w.onclose = () => {
      if (watcher === w) watcher = null;
      dismiss("back");
    };
    watcher = w;
    return true;
  }
  function disarm(): void {
    const w = watcher;
    watcher = null;
    w?.destroy();
  }
  function push(): void {
    if (!key) return;
    router.pushState("", { ...router.state, [key]: true });
    pushedIndex = router.historyIndex();
    pushed = true;
  }
  function pop(): void {
    if (!key || !pushed) return;
    pushed = false;
    if (!ours()) return;
    const index = router.historyIndex();
    if (index !== null && index === pushedIndex && router.hasShallowEntry()) {
      popping = true;
      history.back();
    } else router.replaceState("", { ...router.state, [key]: undefined });
    pushedIndex = null;
  }

  function dismiss(reason: OverlayDismissReason): boolean {
    if (!open || dismissed) return false;
    dismissed = true;
    const ok = options.onDismiss({ reason }) !== false;
    if (!ok) {
      dismissed = false;
      if (reason === "back" && key) {
        // The browser already left our entry: put it back.
        pushed = false;
        push();
      } else rearm();
      return false;
    }
    disarm();
    if (reason === "back") {
      pushed = false;
      pushedIndex = null;
    } else pop();
    return true;
  }

  function rearm(): void {
    if (open && !dismissed) arm();
  }
  function leave(): void {
    const i = cycles.indexOf(cycle);
    if (i < 0) return;
    cycles.splice(i, 1);
    syncCycles();
  }

  // Back over our entry (popstate) dismisses; the entry coming back reopens.
  let stop: (() => void) | undefined;
  if (key)
    stop = $effect.root(() => {
      $effect(() => {
        const here = present();
        if (popping) {
          // Our own `history.back()`: wait until it has landed.
          if (!here) popping = false;
          return;
        }
        if (open && !dismissed && pushed && !here) {
          pushed = false;
          dismiss("back");
        } else if (!open && here) options.onRestore?.();
      });
    });

  return {
    get open() {
      return open;
    },
    start() {
      if (open) return;
      open = true;
      dismissed = false;
      cycles.push(cycle);
      if (key) syncCycles();
      if (key) {
        if (!ours()) push();
        else {
          // Restored on mount or by Forward: the entry is already ours.
          pushed = true;
          pushedIndex = router.historyIndex();
        }
      } else arm();
    },
    dismiss,
    rearm,
    end() {
      if (!open) return;
      disarm();
      if (!dismissed) pop();
      open = false;
      dismissed = false;
      leave();
    },
    restored: ours,
    destroy() {
      disarm();
      stop?.();
      open = false;
      leave();
    },
  };
}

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
 *   set no CloseWatcher is created (Back has one handler). A router that keeps
 *   its state in memory (`historyIndex()` is null) has no entry Back could
 *   reach: there the surface falls back to `closeOnBack`.
 *
 * Mixed in a nested stack, Back has one handler too: while a surface higher
 * up owns a history entry, the surfaces below it hold no armed CloseWatcher
 * (Chromium would hand Back to the lowest watcher first). They re-arm when
 * that surface closes.
 *
 * One Back closes one layer: Chromium groups watchers created without a user
 * activation in between and closes the whole group, top first, for one Back.
 * Only the first of them dismisses; the others are armed again.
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
  /**
   * What happens to the entry once the person went on to another page from the
   * open surface. `reopen` (default): coming back to it reopens the surface, as
   * a list's filters are found again. `pass`: the surface was only the way
   * there (a navigation drawer), so coming back goes over its entry.
   */
  afterLeaving?: "reopen" | "pass";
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
  /**
   * Leave the entry to the navigation that starts now (a link inside the
   * surface that replaces the current entry): the end of the cycle then does
   * not go Back, which would race with it. Should the navigation add an entry
   * instead, Back passes ours.
   */
  release(): void;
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
  /** The surface owns an entry in browser history. */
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

/** Watchers are numbered in the order they were created. */
let created = 0;
/** While a Back is being handled: the newest watcher that existed when it came. */
let handledUpTo = 0;
/**
 * Whether watcher `serial` belongs to a Back that already dismissed a layer.
 * The first one to ask takes the Back. The watchers of one group close in one
 * task, so the next task ends it and arms the spent ones again, in stack order.
 */
function backTaken(serial: number): boolean {
  if (serial <= handledUpTo) return true;
  if (handledUpTo === 0)
    setTimeout(() => {
      handledUpTo = 0;
      syncCycles();
    });
  handledUpTo = created;
  return false;
}

/**
 * How long (ms) after `history.back()` the entry's disappearance is still that
 * traversal landing. Later, a host cancelled it and the person went Back.
 */
const TRAVERSAL_MS = 1000;

/** Create the Back controller of one surface. */
export function createOverlayBack(options: OverlayBackOptions): OverlayBack {
  const { router, historyEntry: key, closeOnBack = true, afterLeaving = "reopen" } = options;
  let open = false;
  let dismissed = false;
  let watcher: CloseWatcherLike | null = null;
  /** The router's history index of the entry we pushed; null when none. */
  let pushedIndex: number | null = null;
  let pushed = false;
  /**
   * A dismissal called `history.back()` over the entry at index `from`, which
   * lands later (popstate) or, when the host cancels the traversal, never.
   * Until it lands the router still shows our entry: not one to restore.
   */
  let popping: { from: number; at: number } | null = null;

  /**
   * The index of our entry when the surface closed with other entries on top
   * of it (a child's). Reached again, it is gone over, not restored.
   */
  let stale: number | null = null;

  const present = () => !!key && router.state[key] === true;
  const ours = () => !popping && present();
  /** The `history.back()` of a dismissal may still land. */
  const landing = () => !!popping && performance.now() - popping.at < TRAVERSAL_MS;
  /** Our entry has been left: the traversal landed below it. */
  const left = (from: number) => !present() || (router.historyIndex() ?? -1) < from;
  /** Whether the surface owns an entry the browser's Back can reach. */
  const inHistory = () => !!key && router.historyIndex() !== null;

  const cycle: Cycle = {
    get history() {
      return inHistory();
    },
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
    if (inHistory() || !closeOnBack || historyAbove(cycle)) return false;
    const Ctor = closeWatcher();
    if (!Ctor) return false;
    disarm();
    const w = new Ctor();
    const serial = ++created;
    w.onclose = () => {
      if (watcher === w) watcher = null;
      if (!backTaken(serial)) dismiss("back");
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
    // Reopened and closed again before the last pop landed: that one does it.
    if (landing() || !present()) return;
    const index = router.historyIndex();
    if (index !== null && index === pushedIndex && router.hasShallowEntry()) {
      popping = { from: index, at: performance.now() };
      history.back();
    } else {
      // Another entry is on top: only that one can be cleared now, ours below
      // still carries the key.
      if (index !== null && pushedIndex !== null && index > pushedIndex) stale = pushedIndex;
      router.replaceState("", { ...router.state, [key]: undefined });
    }
    pushedIndex = null;
  }

  /**
   * While closed over a stale entry: go Back once more when it is reached.
   * True while the current entry must not reopen the surface; entries above
   * the stale one carry the key too (they copied the state below them).
   */
  function skipStale(here: boolean): boolean {
    if (stale === null) return false;
    const index = router.historyIndex();
    if (index !== null && index > stale) return true;
    const reached = index === stale && here;
    stale = null;
    if (!reached) return false;
    if (router.hasShallowEntry()) {
      popping = { from: index!, at: performance.now() };
      history.back();
    }
    return true;
  }

  /** Forget our entry where it is; when it is reached again, it is passed. */
  function release(): void {
    if (!open || !pushed || pushedIndex === null) return;
    // Below it the person went Back over it: nothing is left to pass.
    if ((router.historyIndex() ?? -1) >= pushedIndex) stale = pushedIndex;
    pushed = false;
    pushedIndex = null;
  }

  function dismiss(reason: OverlayDismissReason): boolean {
    if (!open || dismissed) return false;
    dismissed = true;
    const ok = options.onDismiss({ reason }) !== false;
    if (!ok) {
      dismissed = false;
      // Back already left our entry: put it back.
      if (reason === "back" && key && !present()) push();
      rearm();
      return false;
    }
    disarm();
    pop();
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
          if (!left(popping.from)) return;
          const own = landing();
          popping = null;
          if (!open || dismissed) return;
          if (own) {
            // It landed under a surface that reopened meanwhile, on our
            // entry: give the surface an entry again.
            push();
            return;
          }
        }
        if (open && !dismissed && pushed && !here) {
          if (afterLeaving === "pass") release();
          pushed = false;
          dismiss("back");
        } else if (!open && !skipStale(here) && here) options.onRestore?.();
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
      if (key) {
        syncCycles();
        stale = null;
        // Landed, or cancelled by the host (the entry stayed ours).
        if (popping && (left(popping.from) || !landing())) popping = null;
        if (!present()) push();
        else {
          // Restored on mount or by Forward, or not left yet: already ours.
          pushed = true;
          pushedIndex = router.historyIndex();
        }
      }
      arm();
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
    release,
    restored: ours,
    destroy() {
      disarm();
      stop?.();
      open = false;
      leave();
    },
  };
}

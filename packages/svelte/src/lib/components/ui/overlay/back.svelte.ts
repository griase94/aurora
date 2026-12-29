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
 * (Chromium would hand Back to the lowest watcher first). The same holds for a
 * surface with `closeOnBack: false` whose caller pushed the entry it opens by (a
 * calendar, a sort list): Back is that entry's. They re-arm when the surface
 * closes.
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
  /**
   * The history entry came back while closed (Forward, a reload): reopen. Left
   * out for a surface nobody goes back to (a navigation drawer): it stays
   * closed, and Back from a page opened over it goes over its entry.
   */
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
  /**
   * Run `next` once the `history.back()` of a dismissal has landed; at once
   * when none is under way. For a navigation that starts from the surface: it
   * would race with that Back, and one that replaced the entry instead would
   * leave SvelteKit with two pages it takes for one, so that Back from the new
   * page changed the address alone.
   */
  afterBack(next: () => void): void;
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
  /** The router's history index the surface opened at; null where Back reaches no entry. */
  readonly index: number | null;
  /** A traversal has landed: see `landAll`. */
  land(): void;
  /** Back is for an entry this surface opened with, on top of the open surface `below`. */
  overrides(below: Cycle): boolean;
  /**
   * Arm or disarm for the cycles above; `reorder` re-creates an armed
   * watcher, so watchers stay in stack order. Returns whether a later cycle
   * must re-create its own.
   */
  sync(reorder: boolean): boolean;
}
const cycles: Cycle[] = [];

/** Whether Back is for the history entry of a cycle above `cycle`. */
function historyAbove(cycle: Cycle): boolean {
  const i = cycles.indexOf(cycle);
  return i >= 0 && cycles.slice(i + 1).some((c) => c.overrides(cycle));
}
function syncCycles(): void {
  let reorder = false;
  for (const c of [...cycles]) reorder = c.sync(reorder);
}

/**
 * A surface may open while a Back from before is still on its way (a row of a
 * sheet closes the sheet and opens a dialog): it counts from where that lands.
 */
function landAll(): void {
  for (const c of cycles) c.land();
  syncCycles();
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

/** Run `next` once the `history.back()` under way has landed, or the host has cancelled it. */
function onceLanded(next: () => void): void {
  // A task later, when the host's router has read the entry it landed on.
  const arrived = () => void setTimeout(run);
  // A host that cancelled the traversal sends no popstate.
  const timer = setTimeout(run, TRAVERSAL_MS);
  function run(): void {
    clearTimeout(timer);
    window.removeEventListener("popstate", arrived);
    next();
  }
  window.addEventListener("popstate", arrived, { once: true });
}

/** A `history.back()` over the entry at index `from`, which `key` stands for. */
type Traversal = { from: number; at: number; key?: string };
/**
 * The latest one per router. One entry is gone over once, whoever asks: the
 * surface that closes, one mounted anew in its place, a link out of it.
 */
const latest = new WeakMap<AuroraRouter, Traversal>();
function underWay(router: AuroraRouter): Traversal | null {
  const last = latest.get(router);
  const pending = last && performance.now() - last.at < TRAVERSAL_MS && router.historyIndex() === last.from;
  return pending ? last : null;
}
function goBack(router: AuroraRouter, from: number, key?: string): Traversal {
  const traversal = { from, at: performance.now(), key };
  latest.set(router, traversal);
  // Landed, it is over: the next entry may get the same index.
  window.addEventListener("popstate", () => latest.get(router) === traversal && latest.delete(router), { once: true });
  history.back();
  return traversal;
}

/**
 * Follow `href` out of an open surface. Its history entry goes first, by a
 * Back that closes it, and the page is added after the one the surface stood
 * on. Replaced by the page instead, that entry would leave SvelteKit with two
 * pages it takes for one: Back would change the address alone.
 */
export function leaveSurface(router: AuroraRouter, href: string): void {
  const follow = () => void router.goto(href);
  const from = router.historyIndex();
  if (from === null || !router.hasShallowEntry()) return follow();
  onceLanded(follow);
  if (!underWay(router)) goBack(router, from);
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
   * Whether that entry has been in browser history. A host may add it after
   * `pushState` returned (SvelteKit 3), or refuse it.
   */
  let landed = false;
  /**
   * The entry the surface pushed last. One it found (restored on mount, by Forward) can be a child's that copied the
   * key, and the surface's own then lies below it.
   */
  let madeIndex: number | null = null;
  /** Going Back over the entries reloads left behind, until one without the key is reached. */
  let clearing = false;
  /**
   * A dismissal called `history.back()` over the entry at index `from`, which
   * lands later (popstate) or, when the host cancels the traversal, never.
   * Until it lands the router still shows our entry: not one to restore.
   */
  let popping: Traversal | null = null;

  /**
   * The index of our entry when the surface closed with other entries on top
   * of it (a child's), or before the host had added it. Reached, it is gone
   * over, not restored.
   */
  let stale: number | null = null;
  /** Destroyed while the host had yet to add the entry: stop once it is left. */
  let finishing = false;

  const present = () => !!key && router.state[key] === true;
  const ours = () => !popping && present();
  /** The `history.back()` of a dismissal may still land. */
  const landing = () => !!popping && performance.now() - popping.at < TRAVERSAL_MS;
  /** Our entry has been left: the traversal landed below it. */
  const left = (from: number) => !present() || (router.historyIndex() ?? -1) < from;
  /** Whether the surface owns an entry the browser's Back can reach. */
  const inHistory = () => !!key && router.historyIndex() !== null;

  // Mounted anew before the Back of the instance before it has landed: not an entry to restore.
  const before = underWay(router);
  if (key && before?.key === key && present()) popping = before;

  let startedAt: number | null = null;
  const cycle: Cycle = {
    get index() {
      return startedAt;
    },
    land() {
      const here = router.historyIndex();
      if (startedAt !== null && here !== null) startedAt = Math.min(startedAt, here);
    },
    overrides: (below) =>
      inHistory() ||
      // The caller's entry: pushed after the surface below had opened.
      (!closeOnBack && startedAt !== null && below.index !== null && startedAt > below.index),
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
    latest.delete(router);
    router.pushState("", { ...router.state, [key]: true });
    own();
    madeIndex = pushedIndex;
  }
  /** The router's current entry, there or coming, is ours. */
  function own(): void {
    pushed = true;
    pushedIndex = router.historyIndex();
    landed = pushedIndex === null || router.hasShallowEntry();
  }
  function pop(): void {
    if (!key || !pushed) return;
    pushed = false;
    // Reopened and closed again before the last pop landed: that one does it.
    if (landing() || !present()) return;
    const index = router.historyIndex();
    if (index !== null && index === pushedIndex) {
      if (router.hasShallowEntry()) popping = underWay(router) ?? goBack(router, index, key);
      else stale = index; // Not there yet: Back now would leave the page.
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
    // Closed before the host had added it: wait until it is there.
    if (reached && !router.hasShallowEntry()) return true;
    stale = null;
    if (!reached) return false;
    popping = goBack(router, index!, key);
    return true;
  }

  function dismiss(reason: OverlayDismissReason): boolean {
    if (!open || dismissed) return false;
    dismissed = true;
    const ok = options.onDismiss({ reason }) !== false;
    if (!ok) {
      dismissed = false;
      // Back already left our entry: put it back.
      if (reason === "back" && key && (!pushed || !present())) push();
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
    if (cycles.length === 0) window.removeEventListener("popstate", landAll);
    syncCycles();
  }

  // Back over our entry (popstate) dismisses; the entry coming back reopens.
  let stop: (() => void) | undefined;
  if (key)
    stop = $effect.root(() => {
      $effect(() => {
        const here = present();
        if (here && router.hasShallowEntry()) landed = true;
        if (popping) {
          // Our own `history.back()`: wait until it has landed.
          if (!left(popping.from)) return;
          const own = landing();
          popping = null;
          if (!open || dismissed) {
            // Every reload with the surface open left one.
            if (clearing && here) {
              stale = router.historyIndex();
              skipStale(true);
            } else clearing = false;
            return;
          }
          if (own) {
            // It landed under a surface that reopened meanwhile, on our
            // entry: give the surface an entry again.
            push();
            return;
          }
        }
        const at = router.historyIndex();
        // Below an entry we pushed lies one from before a reload. It carries the key again when it is reached (SvelteKit
        // starts a server-rendered page without the state the entry still holds): the key alone does not say we are on
        // ours.
        const below =
          here && landed && pushedIndex !== null && pushedIndex === madeIndex && at !== null && at < pushedIndex;
        if (open && !dismissed && pushed && (!here || below)) {
          pushed = false;
          // Another page was opened on top of an entry nobody goes back to.
          if (!options.onRestore && landed && pushedIndex !== null && at !== null && at > pushedIndex)
            stale = pushedIndex;
          // An entry the host refused was never there to go Back from.
          if (landed && dismiss("back") && below) {
            // Nobody opened that one since the reload: go over it as well.
            clearing = true;
            stale = at;
            skipStale(true);
          }
        } else if (!open && !skipStale(here) && here && !finishing) options.onRestore?.();
        if (finishing && stale === null) queueMicrotask(() => stop?.());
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
      startedAt = router.historyIndex();
      if (cycles.length === 0) window.addEventListener("popstate", landAll);
      cycles.push(cycle);
      if (key || !closeOnBack) syncCycles();
      if (key) {
        stale = null;
        clearing = false;
        // Landed, or cancelled by the host (the entry stayed ours).
        if (popping && (left(popping.from) || !landing())) popping = null;
        if (!present()) push();
        else {
          // Restored on mount or by Forward, or not left yet: already ours.
          own();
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
    afterBack(next) {
      if (!popping || !landing() || left(popping.from)) return next();
      onceLanded(next);
    },
    restored: ours,
    destroy() {
      disarm();
      finishing = stale !== null && stale === router.historyIndex() && !router.hasShallowEntry();
      if (!finishing) stop?.();
      open = false;
      leave();
    },
  };
}

/**
 * What the shell knows about scrolling: whether content runs under an edge of
 * a scroller (the fades of the pinned bars), and where main stood on each
 * history entry when main is the scroller.
 */
import { RESTORE_HOLD_MS } from "./timing.js";

/** Whether content continues before the start edge and after the end edge of a scroller. */
export interface ScrollEdges {
  before: boolean;
  after: boolean;
}

/** The nearest scrolling ancestor of `node`; null for the page itself. */
export function scrollerOf(node: Element): HTMLElement | null {
  for (let el = node.parentElement; el; el = el.parentElement) {
    if (el === document.body || el === document.documentElement) return null;
    if (/auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
  }
  return null;
}

/** How far a scroller is from its two ends, as edges; null reads the page. */
export function readEdges(scroller: HTMLElement | null, axis: "x" | "y" = "y"): ScrollEdges {
  const el = scroller ?? document.documentElement;
  const y = axis === "y";
  // Right to left, scrollLeft runs from 0 to a negative end.
  const at = y ? (scroller ? scroller.scrollTop : window.scrollY) : Math.abs(el.scrollLeft);
  const view = y ? (scroller ? el.clientHeight : window.innerHeight) : el.clientWidth;
  const size = y ? el.scrollHeight : el.scrollWidth;
  return { before: at > 0.5, after: at + view < size - 1.5 };
}

/**
 * Reports the edges of a scroller (null: the page) now and whenever it scrolls,
 * its box or its children change size, or children come and go. `content` is
 * watched as well: the element whose height is the page's.
 */
export function watchEdges(
  scroller: HTMLElement | null,
  report: (edges: ScrollEdges) => void,
  options: { axis?: "x" | "y"; content?: Element | null } = {},
): () => void {
  const target: HTMLElement | Window = scroller ?? window;
  const update = () => report(readEdges(scroller, options.axis));
  target.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
  if (scroller) ro?.observe(scroller);
  if (options.content) ro?.observe(options.content);
  for (const child of scroller?.children ?? []) ro?.observe(child);
  const mo =
    scroller && typeof MutationObserver !== "undefined"
      ? new MutationObserver((records) => {
          for (const r of records) {
            for (const n of r.removedNodes) if (n instanceof Element && n.parentNode !== scroller) ro?.unobserve(n);
            for (const n of r.addedNodes) if (n instanceof Element && n.parentNode === scroller) ro?.observe(n);
          }
          update();
        })
      : null;
  if (scroller) mo?.observe(scroller, { childList: true });
  update();
  return () => {
    target.removeEventListener("scroll", update);
    window.removeEventListener("resize", update);
    ro?.disconnect();
    mo?.disconnect();
  };
}

/** The browser's list of history entries, where it has one (the Navigation API). */
type EntryList = EventTarget & { currentEntry?: { key?: string } | null };
const entryList = () => (window as { navigation?: EntryList }).navigation;

/** The current history entry: its own key where the browser has one, else its address. */
function entryKey(): string {
  return entryList()?.currentEntry?.key ?? location.href;
}

/**
 * The scroll positions of a scroller the browser does not restore, one per
 * history entry. An entry has a place from its first moment, not only after a
 * scroll: a filter, a hash link and a sheet with an entry of its own start
 * where the page stands. `top` is always where the scroller stands now.
 */
export function scrollMemory() {
  const saved = new Map<string, number>();
  let key = entryKey();
  /** Back or forward was pressed and its page has not come yet: the scroller still shows the page before. */
  let popped = false;
  /**
   * Where the scroller was last seen or put. A page drawn anew is short for a
   * moment, and the browser has cut the scroller's own place by then.
   */
  let stood = 0;
  return {
    /** The shell begins to watch a scroller that may have been scrolled before. */
    begin(top: number): void {
      stood = top;
    },
    /** Back or forward was pressed. `stays`: only the entry changes, not the page (a closed sheet), so no page change follows. */
    pop(stays: boolean, top: number): void {
      popped = !stays;
      if (!stays) return;
      key = entryKey();
      saved.set(key, top);
    },
    /** The browser has a new entry, or says so only now. `pushed`: a new one, so a pop before it has no page to come. */
    entry(pushed: boolean, top: number): void {
      if (pushed) popped = false;
      if (popped || entryKey() === key) return;
      key = entryKey();
      saved.set(key, top);
    },
    /** Remember where the current entry stands. */
    save(top: number): void {
      if (!popped) key = entryKey();
      stood = top;
      saved.set(key, top);
    },
    /**
     * The page's address has changed: where the scroller belongs now, or null
     * to leave it alone. `samePage`: the app says it is the page before, though
     * its path may be another and its content drawn anew.
     */
    turn(samePath: boolean, top: number, samePage = samePath): number | null {
      key = entryKey();
      const place = popped ? saved.get(key) : undefined;
      popped = false;
      if (place !== undefined) return (stood = place);
      const still = samePage && samePath;
      stood = still ? top : samePage ? stood : 0;
      saved.set(key, stood);
      return still ? null : stood;
    },
  };
}

/** Calls back when the browser makes or changes a history entry by anything but back and forward. */
export function watchEntries(report: (pushed: boolean) => void): () => void {
  const list = entryList();
  const change = (e: Event) => {
    const how = (e as Event & { navigationType?: string | null }).navigationType;
    if (how !== "traverse") report(how === "push");
  };
  const hash = () => report(false);
  list?.addEventListener?.("currententrychange", change);
  window.addEventListener("hashchange", hash);
  return () => {
    list?.removeEventListener?.("currententrychange", change);
    window.removeEventListener("hashchange", hash);
  };
}

/** What a person does to scroll for themselves. */
const TAKES_OVER = ["wheel", "touchstart", "keydown"] as const;

/**
 * Puts a scroller at `top`. A page whose content comes later is too short at
 * first: the place is held until it fits, the person scrolls or `RESTORE_HOLD_MS`
 * are over. `holding` tells when that starts and ends. Returns the way to let go.
 */
export function restoreScroll(
  scroller: HTMLElement,
  top: number,
  holding: (on: boolean) => void,
): () => void {
  scroller.scrollTop = top;
  if (scroller.scrollTop >= top - 1) return () => {};
  let live = true;
  const release = () => {
    if (!live) return;
    live = false;
    clearTimeout(timer);
    unwatch();
    for (const type of TAKES_OVER) window.removeEventListener(type, onTakeOver, true);
    scroller.removeEventListener("pointerdown", onBar);
    holding(false);
  };
  /** A key or a finger in a dialog over the page, or in the bars, does not scroll it: only what reaches the scroller, or nothing in particular. */
  const onTakeOver = (e: Event) => {
    const at = e.target;
    if (!(at instanceof Element) || at.contains(scroller) || scroller.contains(at)) release();
  };
  /** A press on the scroller itself is one on its scrollbar, or beside the content. */
  const onBar = (e: Event) => {
    if (e.target === scroller) release();
  };
  holding(true);
  const timer = setTimeout(release, RESTORE_HOLD_MS);
  for (const type of TAKES_OVER) window.addEventListener(type, onTakeOver, { capture: true, passive: true });
  scroller.addEventListener("pointerdown", onBar);
  let unwatch = () => {};
  unwatch = watchEdges(scroller, () => {
    if (!live) return;
    scroller.scrollTop = top;
    // The scroll event that saves the place comes after this one is done.
    if (scroller.scrollTop >= top - 1) release();
  });
  if (!live) unwatch();
  return release;
}

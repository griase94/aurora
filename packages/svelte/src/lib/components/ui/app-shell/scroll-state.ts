/**
 * What the shell knows about scrolling: whether content runs under an edge of
 * a scroller (the fades of the pinned bars), and where main stood on each
 * history entry when main is the scroller.
 */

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
          for (const r of records) for (const n of r.addedNodes) if (n instanceof Element) ro?.observe(n);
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

/** The current history entry: its own key where the browser has one, else its address. */
function entryKey(): string {
  const nav = (window as { navigation?: { currentEntry?: { key?: string } | null } }).navigation;
  return nav?.currentEntry?.key ?? location.href;
}

/**
 * The scroll positions of a scroller the browser does not restore, one per
 * history entry. `turn` is called when the page has changed: it answers where
 * the scroller belongs now, or null to leave it alone.
 */
export function scrollMemory() {
  const saved = new Map<string, number>();
  let key = entryKey();
  let popped = false;
  return {
    /** Back or forward was pressed: the next page change restores. */
    pop(): void {
      popped = true;
    },
    /** Remember where the current entry stands. */
    save(top: number): void {
      saved.set(key, top);
    },
    turn(samePath: boolean): number | null {
      key = entryKey();
      const back = popped;
      popped = false;
      if (back && saved.has(key)) return saved.get(key)!;
      if (samePath) return null;
      saved.delete(key);
      return 0;
    },
  };
}

/**
 * What a toaster's end corner hangs on, as it was before the Toaster chose
 * its corner by the window's width.
 *  - `page`: beside the page column, once the window's corner is more than a
 *    toast's width away from there.
 *  - `window`: the window's corner at every width.
 * @deprecated Drop it for the default, or name a `position`. The place beside the page has no replacement.
 */
export type ToasterAnchor = "page" | "window";

/** The width svelte-sonner gives a toast outside a compact box. */
export const TOAST_WIDTH = 356;

/** svelte-sonner's own distance from the window's edge outside a compact box, in px. */
export const TOAST_EDGE = 24;

/**
 * The window from which a stack without a `position` takes the top end corner,
 * in px: the kit's one breakpoint for a very wide window (`--breakpoint-rail`).
 */
export const WIDE_WINDOW = 2240;

/** The column the page's content stands in, drawn by PageShell, and its frame. */
const PAGE_COLUMN = '[data-slot="page-shell-column"]';
const PAGE_FRAME = "[data-page-shell]";

/**
 * How far the stack stands in from the window's end edge so that it starts
 * where the page column ends; null while that is no real gain over the
 * window's corner (less than a toast's width). The column's own gutter is the
 * gap between the two.
 */
export function besideColumn(
  column: { left: number; right: number },
  windowWidth: number,
  dir: "ltr" | "rtl",
): number | null {
  const room = dir === "rtl" ? column.left : windowWidth - column.right;
  const inset = Math.floor(room - TOAST_WIDTH);
  return inset >= TOAST_WIDTH ? inset : null;
}

/**
 * The width a fixed stack stands in. With room kept for a scrollbar that does
 * not show (`scrollbar-gutter`), clientWidth counts that room and the root's
 * own box does not.
 */
export function innerRoom(): number {
  const root = document.documentElement;
  return root.getBoundingClientRect().width || root.clientWidth;
}

/** The page column on screen; one that is hidden has no place to stand beside. */
function visibleColumn(): { el: Element; box: DOMRect } | null {
  for (const el of document.querySelectorAll(PAGE_COLUMN)) {
    const box = el.getBoundingClientRect();
    if (box.width > 0) return { el, box };
  }
  return null;
}

/**
 * Follows the page column while toasts show: calls back with its box, null
 * without one, at once and whenever the column may stand elsewhere. That is when the window or
 * the column changes size, when its frame does (a sidebar opens: the column
 * moves at its own width), and when the page does (a navigation brings another
 * column, or the first one). Returns the way to stop.
 */
function followPage(onColumn: (column: DOMRect | null) => void): () => void {
  let watched: Element[] = [];
  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
  function measure() {
    const column = visibleColumn();
    const frame = column?.el.closest(PAGE_FRAME);
    const next = [column?.el, frame].filter((el): el is Element => !!el);
    for (const el of watched) if (!next.includes(el)) observer?.unobserve(el);
    for (const el of next) if (!watched.includes(el)) observer?.observe(el);
    watched = next;
    onColumn(column?.box ?? null);
  }
  measure();
  observer?.observe(document.body);
  window.addEventListener("resize", measure);
  return () => {
    observer?.disconnect();
    window.removeEventListener("resize", measure);
  };
}

/** The inset that puts the stack beside the page column, while toasts show. */
export function followColumn(
  dir: "ltr" | "rtl",
  onInset: (inset: number | null) => void,
): () => void {
  return followPage((column) =>
    onInset(column && besideColumn(column, innerRoom(), dir)),
  );
}

/**
 * Whether the top end corner is the stack's: a very wide window, and a page
 * that does not reach under a toast there. A page's main button stands at its
 * top end, so where the column runs on into the corner the stack stays at the
 * bottom. Without a PageShell there is no column to ask, and the corner is free.
 */
export function wideCornerFree(dir: "ltr" | "rtl"): boolean {
  if (window.innerWidth < WIDE_WINDOW) return false;
  const box = visibleColumn()?.box;
  if (!box) return true;
  // The stack stands inside a classic scrollbar, so the room is too.
  const room = dir === "rtl" ? box.left : innerRoom() - box.right;
  return room >= TOAST_WIDTH + TOAST_EDGE;
}

/**
 * Chooses the corner when the first toast comes, and holds it while toasts
 * show: svelte-sonner draws another corner as another list, which starts every
 * toast anew, its timer and its announcement too. The stack only ever gives the
 * corner back, where the page or a narrower window brings something to press
 * under it. Returns the way to stop.
 */
export function holdWideCorner(dir: "ltr" | "rtl", onFree: (free: boolean) => void): () => void {
  let held = true;
  return followPage(() => {
    if (!held) return;
    held = wideCornerFree(dir);
    onFree(held);
  });
}

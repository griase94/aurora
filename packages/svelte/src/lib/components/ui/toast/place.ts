/**
 * What a toaster's end corner hangs on.
 *  - `page` (default): the page column. A window much wider than the page
 *    leaves the corner far from the work; the stack then stands right beside
 *    the column. While the corner is less than a toast's width away from
 *    there, or without a PageShell, it is the corner.
 *  - `window`: the window's corner at every width.
 */
export type ToasterAnchor = "page" | "window";

/** The width svelte-sonner gives a toast outside a compact box. */
export const TOAST_WIDTH = 356;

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

/** The page column on screen; one that is hidden has no place to stand beside. */
function visibleColumn(): { el: Element; box: DOMRect } | null {
  for (const el of document.querySelectorAll(PAGE_COLUMN)) {
    const box = el.getBoundingClientRect();
    if (box.width > 0) return { el, box };
  }
  return null;
}

/**
 * Follows the page column while toasts show: calls back with the inset at
 * once and whenever the column may stand elsewhere. That is when the window or
 * the column changes size, when its frame does (a sidebar opens: the column
 * moves at its own width), and when the page does (a navigation brings another
 * column, or the first one). Returns the way to stop.
 */
export function followColumn(
  dir: "ltr" | "rtl",
  onInset: (inset: number | null) => void,
): () => void {
  let watched: Element[] = [];
  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
  function measure() {
    const column = visibleColumn();
    const frame = column?.el.closest(PAGE_FRAME);
    const next = [column?.el, frame].filter((el): el is Element => !!el);
    for (const el of watched) if (!next.includes(el)) observer?.unobserve(el);
    for (const el of next) if (!watched.includes(el)) observer?.observe(el);
    watched = next;
    onInset(column ? besideColumn(column.box, document.documentElement.clientWidth, dir) : null);
  }
  measure();
  observer?.observe(document.body);
  window.addEventListener("resize", measure);
  return () => {
    observer?.disconnect();
    window.removeEventListener("resize", measure);
  };
}

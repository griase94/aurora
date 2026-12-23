/**
 * What a toaster's end corner hangs on.
 *  - `page` (default): the page column. A window much wider than the page
 *    leaves the corner far from the work; the stack then stands right beside
 *    the column. Without that much room, or without a PageShell, the corner.
 *  - `window`: the window's corner at every width.
 */
export type ToasterAnchor = "page" | "window";

/** The width svelte-sonner gives a toast outside a compact box. */
export const TOAST_WIDTH = 356;
/** The least distance to the window's edge: svelte-sonner's own. */
export const TOAST_EDGE = 24;

/** The column the page's content stands in, drawn by PageShell. */
const PAGE_COLUMN = '[data-slot="page-shell-column"]';

/**
 * How far the stack stands in from the window's end edge so that it starts
 * where the page column ends; null where the window's corner is as near. The
 * column's own gutter is the gap between the two.
 */
export function besideColumn(
  column: { left: number; right: number },
  windowWidth: number,
  dir: "ltr" | "rtl",
): number | null {
  const room = dir === "rtl" ? column.left : windowWidth - column.right;
  const inset = Math.floor(room - TOAST_WIDTH);
  return inset > TOAST_EDGE ? inset : null;
}

/**
 * Follows the page column while toasts show: calls back with the inset at
 * once, when the window or the column changes size, and when a navigation
 * replaces the column. Returns the way to stop.
 */
export function followColumn(
  dir: "ltr" | "rtl",
  onInset: (inset: number | null) => void,
): () => void {
  let column: Element | null = null;
  const observer = new ResizeObserver(measure);
  function measure() {
    const found = document.querySelector(PAGE_COLUMN);
    if (found !== column) {
      if (column) observer.unobserve(column);
      if (found) observer.observe(found);
      column = found;
    }
    onInset(
      found
        ? besideColumn(
            found.getBoundingClientRect(),
            document.documentElement.clientWidth,
            dir,
          )
        : null,
    );
  }
  measure();
  window.addEventListener("resize", measure);
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", measure);
  };
}

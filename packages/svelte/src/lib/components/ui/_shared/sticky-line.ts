/**
 * Where a sticky element pins, as its scroll container measures it.
 *
 * A sticky `top` counts from inside the container's padding, an
 * IntersectionObserver's root from its edge: the two differ by the padding.
 */
const SCROLLING = /(auto|scroll|overlay)/;

/** The nearest scrolling ancestor, or null for the viewport. */
export function scrollParent(node: Element): Element | null {
  for (let el = node.parentElement; el; el = el.parentElement) {
    if (el === document.body || el === document.documentElement) return null;
    const s = getComputedStyle(el);
    if (SCROLLING.test(s.overflowY) || SCROLLING.test(s.overflow)) return el;
  }
  return null;
}

/**
 * The line `node` pins on, px from the edge of `root`: its own computed `top`
 * (or `bottom`) plus the container's padding on that side.
 */
export function stickyLine(
  node: Element,
  edge: "top" | "bottom" = "top",
  root: Element | null = scrollParent(node),
): number {
  const own = parseFloat(getComputedStyle(node)[edge]) || 0;
  if (!root) return own;
  const side = edge === "top" ? "paddingTop" : "paddingBottom";
  return own + (parseFloat(getComputedStyle(root)[side]) || 0);
}

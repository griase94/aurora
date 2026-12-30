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
 * Whether `el` stands whole in the window inside chrome that is pinned over the
 * page right now: sticky, and `data-stuck` (`use:stuck`, ListHead). Such chrome
 * keeps the page's scroll padding free for itself, so a browser asked to reveal
 * something in it, a focus included, scrolls the page back to where the chrome
 * rests. There is nothing to reveal. Inside a box of the chrome that scrolls by
 * itself there may be, and a cell pinned sideways may lie under the chrome. So
 * may a head that the end of its group has pushed off its line.
 */
export function inPinnedSight(el: Element): boolean {
  const pinned = el.closest("[data-stuck]");
  // The attribute says where it stands, not that it is sticky at this width.
  if (!pinned || getComputedStyle(pinned).position !== "sticky") return false;
  const { top, bottom } = el.getBoundingClientRect();
  if (top < 0 || bottom > window.innerHeight) return false;
  const root = scrollParent(pinned);
  return scrollParent(el) === root && restsOnLine(pinned, root);
}

/** Whether a sticky `node` stands on the line it pins on, at either edge. */
function restsOnLine(node: Element, root: Element | null): boolean {
  const own = getComputedStyle(node);
  const at = node.getBoundingClientRect();
  const from = root ? root.getBoundingClientRect().top + root.clientTop : 0;
  const to = root ? from + root.clientHeight : window.innerHeight;
  // An edge that is `auto` holds nothing.
  const rests = (edge: "top" | "bottom", off: (line: number) => number) =>
    !Number.isNaN(parseFloat(own[edge])) &&
    Math.abs(off(stickyLine(node, edge, root))) <= 1;
  return (
    rests("top", (line) => at.top - from - line) ||
    rests("bottom", (line) => to - line - at.bottom)
  );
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

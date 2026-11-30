/**
 * The DOM half of anatomy pins: what a part looks like on screen, measured
 * live. pin.ts decides where a tag goes from these numbers; the Handbuch's
 * Anatomy block and Atlas's anatomy layer both measure through here, so
 * the two sites place a pin by one rule.
 */

export function painted(el: Element): boolean {
  const s = getComputedStyle(el);
  return (
    s.backgroundColor !== "rgba(0, 0, 0, 0)" ||
    s.backgroundImage !== "none" ||
    parseFloat(s.borderTopWidth) > 0 ||
    parseFloat(s.borderLeftWidth) > 0 ||
    s.boxShadow !== "none"
  );
}

/** A run of words rather than a box: no fill, no edge, text of its own. */
export function isTextLike(el: Element): boolean {
  if (painted(el)) return false;
  return [...el.childNodes].some(
    (c) => c.nodeType === Node.TEXT_NODE && c.textContent?.trim(),
  );
}

/**
 * A line an ancestor hides (a chart's tooltip at opacity 0, text outside
 * an overflow box): its rect is real, its words are not on screen.
 */
function clipped(r: DOMRect, from: Element, stop: Element): boolean {
  for (
    let a: Element | null = from;
    a && a !== stop.parentElement;
    a = a.parentElement
  ) {
    const s = getComputedStyle(a);
    // A tooltip waiting for hover: opacity 0 on a wrapper.
    if (s.opacity === "0") return true;
    if (s.overflowX === "visible" && s.overflowY === "visible") continue;
    const b = a.getBoundingClientRect();
    if (
      r.right <= b.left ||
      r.left >= b.right ||
      r.bottom <= b.top ||
      r.top >= b.bottom
    )
      return true;
  }
  return false;
}

/** Every rendered line box of the text an element holds, in reading order. */
export function linesOf(el: Element, skip?: Element | null): DOMRect[] {
  const out: DOMRect[] = [];
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.textContent?.trim() || (skip && skip.contains(n))) continue;
    // Text nobody sees is no obstacle: an sr-only label is a 1px box
    // whose words still report full-size rects.
    const parent = n.parentElement;
    const box = parent?.getBoundingClientRect();
    if (!parent || !box || box.width <= 1 || box.height <= 1) continue;
    if (
      parent.checkVisibility &&
      !parent.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
      })
    )
      continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const r of range.getClientRects())
      if (r.width > 0 && r.height > 0 && !clipped(r, parent, el)) out.push(r);
  }
  return out;
}

/** The box a part occupies; `display: contents` has none, so its children's union. */
export function boxOf(el: Element): DOMRect | null {
  if (getComputedStyle(el).display === "contents") {
    const rects = [...el.children]
      .map((c) => c.getBoundingClientRect())
      .filter((r) => r.width > 1 || r.height > 1);
    if (rects.length === 0) return null;
    const left = Math.min(...rects.map((r) => r.left));
    const top = Math.min(...rects.map((r) => r.top));
    const right = Math.max(...rects.map((r) => r.right));
    const bottom = Math.max(...rects.map((r) => r.bottom));
    return new DOMRect(left, top, right - left, bottom - top);
  }
  const r = el.getBoundingClientRect();
  // display:none gives 0x0 and sr-only 1x1: neither is a part to point at.
  return r.width <= 1 && r.height <= 1 ? null : r;
}

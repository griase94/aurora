// A wall tile must never show a truncated or clipped specimen: an ellipsis or
// a half-visible control on the most-seen surface reads as a broken
// component. These checks find text that does not fit its own box (an
// ellipsis, or a figure running into its neighbour) and content that sticks
// out of the specimen's layout box. The tile answers by laying the specimen
// out wider and scaling it down, the same move a designer makes.
//
// Both checks measure rendered boxes, never scrollWidth: a full-bleed
// ::before wash or a clipped decoration inflates scrollWidth by hundreds of
// pixels while nothing visible spills (EntityRow's hover wash did, and grew
// every list tile to the 1180 px cap).

const SR = ".sr-only, .sc-sr, [data-sr-twin]";

/** True when an element is visually hidden (sr-only twins, clipped tables). */
function hidden(el: Element): boolean {
  if (el.closest(SR)) return true;
  const cs = getComputedStyle(el);
  return (
    cs.visibility === "hidden" ||
    cs.display === "none" ||
    cs.opacity === "0" ||
    cs.clip === "rect(0px, 0px, 0px, 0px)" ||
    cs.clipPath === "inset(50%)"
  );
}

/** The first element whose own text is cut or runs past its box, or null. */
export function truncatedText(root: HTMLElement): HTMLElement | null {
  const range = document.createRange();
  for (const el of root.querySelectorAll<HTMLElement>("*")) {
    if (el instanceof SVGElement) continue;
    if (!(el.textContent ?? "").trim() || hidden(el)) continue;
    const cs = getComputedStyle(el);
    // A scroller the component means to scroll is not a truncation, and a
    // placed label (a chart's month under its tick) overhangs on purpose.
    if (cs.overflowX === "auto" || cs.overflowX === "scroll") continue;
    if (cs.position === "absolute" && cs.textOverflow !== "ellipsis") continue;
    // An ellipsis: the box says so itself.
    if (cs.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1)
      return el;
    // Own text running past the element's box: a nowrap line or a figure
    // pushed into its neighbour.
    const box = el.getBoundingClientRect();
    if (box.width < 2) continue;
    for (const n of el.childNodes) {
      if (n.nodeType !== Node.TEXT_NODE || !n.textContent?.trim()) continue;
      range.selectNodeContents(n);
      const t = range.getBoundingClientRect();
      const over = { r: t.right - box.right, l: box.left - t.left };
      // Centred on a tick and a little wider than it (a chart's month under
      // a narrow column) overhangs both sides evenly: placed, not cut.
      if (over.r > 1.5 && over.l > 1.5 && Math.abs(over.r - over.l) < 2)
        continue;
      if (t.width && (over.r > 1.5 || over.l > 1.5)) return el;
    }
  }
  return null;
}

/** How far the specimen's visible content reaches past its own layout box (px). */
export function spill(inner: HTMLElement): number {
  const edge = inner.getBoundingClientRect();
  let reach = edge.right;
  for (const el of inner.querySelectorAll("*")) {
    if (hidden(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    // Only what paints can be seen spilling: a scroller's bare box that
    // bleeds 4 px for its focus rings is not content.
    if (!(el instanceof SVGElement) && !painted(el, getComputedStyle(el)))
      continue;
    // Something its own ancestor clips is not seen, so it does not spill.
    if (clippedBy(el, inner, r)) continue;
    reach = Math.max(reach, r.right);
  }
  // Rects are in screen pixels: undo the tile's scale.
  const scale = edge.width / (inner.offsetWidth || edge.width);
  return Math.max(0, (reach - edge.right) / (scale || 1));
}

/** True when an ancestor between el and root clips el's overflow away. */
function clippedBy(el: Element, root: Element, r: DOMRect): boolean {
  for (let a = el.parentElement; a && a !== root; a = a.parentElement) {
    const cs = getComputedStyle(a);
    if (cs.overflowX !== "visible") {
      const q = a.getBoundingClientRect();
      if (r.right > q.right + 1) return true;
    }
  }
  return false;
}

/**
 * The first text element an ancestor inside the specimen cuts off at the
 * bottom (a fixed-height stage too short for its body), or null. Vertical
 * clip is the cut edge the sideways checks never saw: Sheet's "Alle
 * zurücksetzen" was half a line under its stage's edge.
 */
export function clippedBelow(inner: HTMLElement): HTMLElement | null {
  const range = document.createRange();
  for (const el of inner.querySelectorAll<HTMLElement>("*")) {
    if (el instanceof SVGElement || hidden(el)) continue;
    for (const n of el.childNodes) {
      if (n.nodeType !== Node.TEXT_NODE || !n.textContent?.trim()) continue;
      range.selectNodeContents(n);
      const t = range.getBoundingClientRect();
      if (t.height < 1) continue;
      for (let a = el.parentElement; a && a !== inner; a = a.parentElement) {
        const cs = getComputedStyle(a);
        // An inert tile cannot be scrolled, so a scroller's edge cuts too.
        if (cs.overflowY === "visible") continue;
        const q = a.getBoundingClientRect();
        // Partly under the edge: wholly hidden text is a component's own
        // scroll or reveal, not a cut.
        if (t.bottom > q.bottom + 1 && t.top < q.bottom - 1) return el;
      }
    }
  }
  return null;
}

/** Elements whose box is what a reader sees: painted, a glyph run, a control. */
function painted(el: Element, cs: CSSStyleDeclaration): boolean {
  if (
    el instanceof SVGSVGElement ||
    el instanceof HTMLImageElement ||
    el instanceof HTMLInputElement ||
    el instanceof HTMLCanvasElement
  )
    return true;
  if (
    cs.backgroundColor !== "rgba(0, 0, 0, 0)" &&
    cs.backgroundColor !== "transparent"
  )
    return true;
  if (cs.backgroundImage !== "none" || cs.boxShadow !== "none") return true;
  if (parseFloat(cs.borderLeftWidth) > 0 || parseFloat(cs.borderRightWidth) > 0)
    return true;
  for (const n of el.childNodes)
    if (n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) return true;
  return false;
}

/**
 * The horizontal extent of what the specimen paints, in layout px from the
 * left of its box, or null when nothing is measurable. A chip laid out in a
 * 360 px box sits at the box's start; the tile centres the box, so the
 * chip hugged the left of its wash (the tile centres this extent instead).
 */
export function paintedSpan(
  inner: HTMLElement,
): { left: number; right: number } | null {
  const edge = inner.getBoundingClientRect();
  const scale = edge.width / (inner.offsetWidth || edge.width) || 1;
  let left = Infinity;
  let right = -Infinity;
  let seen = 0;
  for (const el of inner.querySelectorAll("*")) {
    if (++seen > 600) return null;
    if (el.closest("svg") && !(el instanceof SVGSVGElement)) continue;
    if (hidden(el)) continue;
    const cs = getComputedStyle(el);
    if (!painted(el, cs)) continue;
    let r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    // A text run's box is its glyphs, not the block it sits in.
    if (
      !(el instanceof SVGElement) &&
      cs.display === "block" &&
      cs.backgroundColor === "rgba(0, 0, 0, 0)"
    ) {
      const range = document.createRange();
      range.selectNodeContents(el);
      const g = range.getBoundingClientRect();
      if (g.width >= 1) r = g;
    }
    left = Math.min(left, r.left);
    right = Math.max(right, r.right);
  }
  if (!Number.isFinite(left)) return null;
  return {
    left: (left - edge.left) / scale,
    right: (right - edge.left) / scale,
  };
}

/**
 * The first element whose text breaks a word across two lines ("Auslag" /
 * "en"), or null. A tile too narrow for a component's words is as broken as
 * a cut one; the cut and ellipsis checks never saw it because nothing is
 * clipped (TaskRow on Home, Checklist at 768). A hyphenated break
 * (hyphens: auto) ends its first line in a hyphen and is allowed.
 */
export function midWordBreak(root: HTMLElement): HTMLElement | null {
  const range = document.createRange();
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const text = n.textContent ?? "";
    const el = n.parentElement;
    if (!el || !text.trim() || hidden(el)) continue;
    if (getComputedStyle(el).hyphens === "auto") continue;
    for (const m of text.matchAll(/[^\s­-]{4,}/gu)) {
      range.setStart(n, m.index!);
      range.setEnd(n, m.index! + m[0].length);
      const rects = [...range.getClientRects()].filter((r) => r.width > 0.5);
      if (
        rects.length > 1 &&
        Math.abs(rects[0]!.top - rects[rects.length - 1]!.top) > 2
      )
        return el;
    }
  }
  return null;
}

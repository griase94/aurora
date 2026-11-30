// Boxes of display:contents markers, and label placement that never lands
// on a component (X-ray) — collision-resolved and tested.
export type Box = { x: number; y: number; w: number; h: number };

export function unionRect(el: Element): DOMRect | null {
  let r: { l: number; t: number; r: number; b: number } | null = null;
  const add = (x: DOMRect) => {
    if (x.width === 0 && x.height === 0) return;
    if (!r) r = { l: x.left, t: x.top, r: x.right, b: x.bottom };
    else {
      r.l = Math.min(r.l, x.left);
      r.t = Math.min(r.t, x.top);
      r.r = Math.max(r.r, x.right);
      r.b = Math.max(r.b, x.bottom);
    }
  };
  const style = getComputedStyle(el);
  if (style.display !== "contents") add(el.getBoundingClientRect());
  else
    for (const c of Array.from(el.childNodes)) {
      if (c.nodeType === 1) {
        const cs = getComputedStyle(c as Element);
        if (cs.position === "fixed") continue;
        const u = unionRect(c as Element);
        if (u) add(u);
      } else if (c.nodeType === 3 && c.textContent?.trim()) {
        const range = document.createRange();
        range.selectNodeContents(c);
        add(range.getBoundingClientRect());
      }
    }
  if (!r) return null;
  const rr = r as { l: number; t: number; r: number; b: number };
  return new DOMRect(rr.l, rr.t, rr.r - rr.l, rr.b - rr.t);
}

export function overlaps(a: Box, b: Box, pad = 2): boolean {
  return (
    a.x < b.x + b.w + pad &&
    a.x + a.w + pad > b.x &&
    a.y < b.y + b.h + pad &&
    a.y + a.h + pad > b.y
  );
}

/**
 * Place a label of size (w,h) OUTSIDE `box`, avoiding every obstacle (the
 * other components' boxes and the labels placed so far) and staying inside
 * `bounds`. Candidates go round the box; the first free one wins.
 */
export function placeLabel(
  box: Box,
  w: number,
  h: number,
  obstacles: Box[],
  bounds: Box,
): Box {
  const gap = 2;
  const cands: Box[] = [
    { x: box.x, y: box.y - h - gap, w, h },
    { x: box.x + box.w - w, y: box.y - h - gap, w, h },
    { x: box.x + (box.w - w) / 2, y: box.y - h - gap, w, h },
    { x: box.x, y: box.y + box.h + gap, w, h },
    { x: box.x + box.w - w, y: box.y + box.h + gap, w, h },
    { x: box.x - w - gap, y: box.y, w, h },
    { x: box.x + box.w + gap, y: box.y, w, h },
    { x: box.x - w - gap, y: box.y + box.h - h, w, h },
    { x: box.x + box.w + gap, y: box.y + box.h - h, w, h },
  ];
  // Then walk further out, row by row, above and below.
  for (let k = 1; k <= 6; k++) {
    cands.push({ x: box.x, y: box.y - (h + gap) * (k + 1), w, h });
    cands.push({ x: box.x, y: box.y + box.h + gap + (h + gap) * k, w, h });
  }
  const inside = (c: Box) =>
    c.x >= bounds.x &&
    c.y >= bounds.y &&
    c.x + c.w <= bounds.x + bounds.w &&
    c.y + c.h <= bounds.y + bounds.h;
  for (const c of cands) {
    if (!inside(c)) continue;
    if (overlaps(c, box, 0)) continue;
    if (obstacles.some((o) => overlaps(c, o))) continue;
    return c;
  }
  // Nothing free inside the bounds: first candidate that avoids components.
  for (const c of cands)
    if (!overlaps(c, box, 0) && !obstacles.some((o) => overlaps(c, o)))
      return c;
  return cands[0]!;
}

/** The first candidate round `box` that avoids every obstacle inside `bounds`, or null. */
export function placeLabelFree(
  box: Box,
  w: number,
  h: number,
  obstacles: Box[],
  bounds: Box,
  avoid?: (c: Box) => boolean,
): Box | null {
  const c = placeLabel(box, w, h, obstacles, bounds);
  if (avoid?.(c)) return null;
  const inside =
    c.x >= bounds.x &&
    c.y >= bounds.y &&
    c.x + c.w <= bounds.x + bounds.w &&
    c.y + c.h <= bounds.y + bounds.h;
  if (!inside || overlaps(c, box, 0) || obstacles.some((o) => overlaps(c, o)))
    return null;
  return c;
}

/**
 * The free spot for a label nearest to `box`, anywhere inside `bounds`: the
 * fallback when no place round the component is free. The X-ray then draws a
 * leader line from the label to its component, so a tag never sits on text.
 */
/** Whether the segment p→q passes through the inside of `b` (Liang–Barsky). */
export function segmentHits(
  p: { x: number; y: number },
  q: { x: number; y: number },
  b: Box,
  pad = 1,
): boolean {
  const x0 = b.x + pad;
  const y0 = b.y + pad;
  const x1 = b.x + b.w - pad;
  const y1 = b.y + b.h - pad;
  if (x1 <= x0 || y1 <= y0) return false;
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  let t0 = 0;
  let t1 = 1;
  for (const [pp, qq] of [
    [-dx, p.x - x0],
    [dx, x1 - p.x],
    [-dy, p.y - y0],
    [dy, y1 - p.y],
  ] as const) {
    if (pp === 0) {
      if (qq < 0) return false;
      continue;
    }
    const r = qq / pp;
    if (pp < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return false;
  }
  return t1 - t0 > 1e-6;
}

/**
 * The free spot for a label nearest its box. `crossing` are boxes its leader
 * line must not run through (a tag above an avatar, its leader across the
 * avatar to the medallion below, read as the avatar's tag).
 */
export function nearestFreeSpot(
  box: Box,
  w: number,
  h: number,
  obstacles: Box[],
  bounds: Box,
  step = 10,
  crossing: Box[] = [],
  avoid?: (c: Box) => boolean,
): Box | null {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  let best: Box | null = null;
  let bestD = Infinity;
  for (let y = bounds.y; y + h <= bounds.y + bounds.h; y += step)
    for (let x = bounds.x; x + w <= bounds.x + bounds.w; x += step) {
      const c = { x, y, w, h };
      const d = (x + w / 2 - cx) ** 2 + (y + h / 2 - cy) ** 2;
      if (d >= bestD) continue;
      if (overlaps(c, box, 0) || obstacles.some((o) => overlaps(c, o)))
        continue;
      if (avoid?.(c)) continue;
      if (crossing.length) {
        const from = { x: x + w / 2, y: y + h / 2 };
        const to = edgePoint(box, from);
        if (crossing.some((o) => segmentHits(from, to, o))) continue;
      }
      best = c;
      bestD = d;
    }
  return best;
}

/** `b` grown by `pad` on every side. */
export function grow(b: Box, pad: number): Box {
  return { x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad };
}

/**
 * Slots on a small component's own bottom edge: the tag straddles the edge,
 * half on the component, so it reads as attached without a leader (a
 * medallion with a 15 px band below it).
 */
export function edgeSlots(box: Box, w: number, h: number): Box[] {
  const y = box.y + box.h - h / 2;
  return [
    { x: box.x + (box.w - w) / 2, y, w, h },
    { x: box.x, y, w, h },
    { x: box.x + box.w - w, y, w, h },
  ];
}

/** The point on `box`'s edge nearest to `p`, for a leader line. */
export function edgePoint(
  box: Box,
  p: { x: number; y: number },
): { x: number; y: number } {
  return {
    x: Math.max(box.x, Math.min(box.x + box.w, p.x)),
    y: Math.max(box.y, Math.min(box.y + box.h, p.y)),
  };
}

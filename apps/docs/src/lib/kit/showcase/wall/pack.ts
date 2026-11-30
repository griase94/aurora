// The wall's placement, in script rather than in CSS `grid-auto-flow: dense`.
// Dense packing in CSS fills holes by pulling later tiles up, so the DOM order
// (and with it the Tab order and a screen reader's reading order) stopped
// matching what the eye reads (WCAG 1.3.2, 2.4.3); and with every big tile at
// the end of the list, the right column stood empty for 5,000 px. Here the
// big tiles are spread over the whole list, a few small ones are kept for the
// tail, the first free cell (row by row) is always filled next, and the result
// is returned in visual order, so the wall renders in the order it is read.

export type Shape = "" | "hero" | "wide" | "tall" | "poster" | "pattern";

/** Columns × rows a shape spans in the cell grid. */
export const SPAN: Record<Shape, readonly [number, number]> = {
  "": [1, 1],
  hero: [2, 2],
  wide: [2, 1],
  tall: [1, 2],
  poster: [2, 3],
  pattern: [2, 2],
};

/**
 * The shapes that may grow a row taller to close a gap (the grouped wall): their specimens are tall to begin with. A small or wide tile that
 * grew to fill a hole stood a one-row specimen in a 1,000 px stage (R1 of the
 * review: row-actions-menu 5 % full), so it never does: the hole is closed by
 * widening a neighbour, or the family ends on a shorter row.
 */
export const GROWS: ReadonlySet<Shape> = new Set([
  "tall",
  "hero",
  "poster",
  "pattern",
]);
/** A growable tile takes at most this many rows more than its shape's own. */
export const GROW_MAX = 1;

export interface Placed<T> {
  item: T;
  col: number;
  row: number;
  w: number;
  h: number;
}

/**
 * Spread the shaped tiles evenly over the list and keep `tail` small tiles
 * back for the end, where they fill whatever the big ones left open.
 */
export function spread<T>(
  items: readonly T[],
  shape: (t: T) => Shape,
  tail = 6,
): T[] {
  const big = items.filter((i) => shape(i) !== "");
  const small = items.filter((i) => shape(i) === "");
  const keep = Math.min(tail, small.length);
  const body = small.slice(0, small.length - keep);
  const end = small.slice(small.length - keep);
  if (!big.length) return [...small];
  const out: T[] = [];
  const every = body.length / big.length;
  let b = 0;
  for (let i = 0; i < body.length; i++) {
    // A big tile first, then about `every` small ones before the next.
    while (b < big.length && b * every <= i) out.push(big[b++]!);
    out.push(body[i]!);
  }
  while (b < big.length) out.push(big[b++]!);
  return [...out, ...end];
}

/**
 * Gap-first placement into `cols` columns. The wall's first free cell (top to
 * bottom, left to right) is always filled next: by the first tile still in
 * line whose whole span fits there; when none fits (only 2-wide tiles left
 * and one column open), the tile to its left grows into it, or else the next
 * tile comes at the size that fits. So no cell stays empty above the last
 * row, whatever the mix of shapes (a tile near the end gives up the rows that
 * would hang below the last one). List-order first-fit left a column of
 * holes down the last tenth of #/all at three columns, where wide tiles
 * outnumbered the small ones that partner them.
 * `rowsOf` lets a caller flatten every span to one row (the flow layouts).
 * `pair`, for those flow layouts, keeps a row to one height class: a row is
 * as tall as its tallest tile, so a short tile beside a tall one floated in
 * a 500 px wash (IconSwap beside ErrorScreen at 768). The cell beside a
 * tile takes the next tile of the same shape; when none is left, the tile
 * takes the whole row.
 * Returned sorted by row, then column: visual order.
 */
export function pack<T>(
  items: readonly T[],
  shape: (t: T) => Shape,
  cols: number,
  rowsOf: (s: Shape) => number = (s) => SPAN[s][1],
  pair = false,
  /**
   * Where nothing left fits a gap, the tiles right above it may grow down a
   * row into it instead of the next tile being narrowed (and its specimen
   * scaled under the 11 px floor). The grouped wall (#/all) packs each
   * family on its own, with fewer small tiles to fill a gap, so it needs this;
   * Home's flat wall keeps one row per tile and leaves it off.
   */
  growDown = false,
): Placed<T>[] {
  const taken: boolean[][] = [];
  /**
   * Cells the grouped wall left open on purpose: no tile still in line fits
   * there at its own width, so the closing pass widens a neighbour into them
   * (or the family ends on a shorter row) instead of a narrowed tile scaling
   * its specimen. Placement skips them; the closing pass sees them as open.
   */
  const open: boolean[][] = [];
  const free = (r: number, c: number) => !taken[r]?.[c] && !open[r]?.[c];
  const fits = (r: number, c: number, w: number, h: number) => {
    if (c + w > cols) return false;
    for (let y = r; y < r + h; y++)
      for (let x = c; x < c + w; x++) if (!free(y, x)) return false;
    return true;
  };
  let r = 0;
  let c = 0;
  /** Move (r, c) on to the first free cell, row by row. */
  const advance = () => {
    while (!free(r, c))
      if (++c === cols) {
        c = 0;
        r++;
      }
  };
  const queue = [...items];
  const out: Placed<T>[] = [];
  /** A placed tile may take one row more only if its shape is tall to begin with (GROWS). */
  const canGrow = (p: Placed<T>) =>
    GROWS.has(shape(p.item)) && p.h < SPAN[shape(p.item)][1] + GROW_MAX;
  while (queue.length) {
    advance();
    const want = (t: T) => {
      const s = shape(t);
      return [Math.min(cols, SPAN[s][0]), rowsOf(s)] as const;
    };
    let i = queue.findIndex((t) => fits(r, c, ...want(t)));
    if (pair && c > 0) {
      const left = out.find((p) => p.row === r && p.col + p.w === c);
      if (left) {
        const like = queue.findIndex(
          (t) => shape(t) === shape(left.item) && fits(r, c, ...want(t)),
        );
        if (like >= 0) i = like;
        else {
          // No partner of its height is left: the tile takes the row.
          let k = 0;
          while (c + k < cols && free(r, c + k)) k++;
          for (let x = c; x < c + k; x++) (taken[r] ??= [])[x] = true;
          left.w += k;
          continue;
        }
      }
    }
    let [w, h] = i >= 0 ? want(queue[i]!) : [0, 0];
    if (i < 0) {
      // Nothing fits as it is. The tile to the left grows into the gap when
      // the cells beside it are free (a wider tile only shows its specimen
      // larger); otherwise the next tile takes the size that fits (1 × 1
      // always does), which may scale a wide specimen down.
      let k = 0;
      while (c + k < cols && free(r, c + k)) k++;
      const left = out.find(
        (p) => p.col + p.w === c && p.row <= r && r < p.row + p.h,
      );
      if (left && fits(left.row, c, k, left.h)) {
        for (let y = left.row; y < left.row + left.h; y++)
          for (let x = c; x < c + k; x++) (taken[y] ??= [])[x] = true;
        left.w += k;
        continue;
      }
      // The tiles right above the gap, covering exactly its columns, grow
      // down into it: a taller cell shows a specimen at full size, a
      // narrowed one scales it down.
      const above = out.filter(
        (p) => p.row + p.h === r && p.col >= c && p.col + p.w <= c + k,
      );
      if (
        growDown &&
        r > 0 &&
        above.reduce((n, p) => n + p.w, 0) === k &&
        above.every(canGrow) &&
        queue.every((t) => want(t)[0] > k)
      ) {
        for (const p of above) {
          for (let x = p.col; x < p.col + p.w; x++) (taken[r] ??= [])[x] = true;
          p.h += 1;
        }
        continue;
      }
      // The grouped wall leaves the cell open for the closing pass rather
      // than narrow a tile (a stretched or scaled specimen is worse
      // than a neighbour that is a column wider).
      if (growDown) {
        for (let x = c; x < c + k; x++) (open[r] ??= [])[x] = true;
        continue;
      }
      // The tile that loses least by narrowing goes first: a tall or big
      // one keeps its height, a wide one (a row, a bar) would only scale.
      const rank = (t: T) =>
        ({ tall: 0, hero: 1, poster: 2, pattern: 3, wide: 4, "": 5 })[
          shape(t)
        ] ?? 5;
      i = queue.reduce(
        (best, t, j) => (rank(t) < rank(queue[best]!) ? j : best),
        0,
      );
      [w, h] = want(queue[i]!);
      while (w > 1 && !fits(r, c, w, 1)) w--;
      while (h > 1 && !fits(r, c, w, h)) h--;
    }
    if (growDown && w === 1 && c > 0) {
      // A one-column cell beside a tall tile: when the tiles still in line
      // cannot fill the whole column, the tile beside it would be left with
      // one small tile in a stage a few rows tall. The column stays open
      // for the closing pass to widen that tile into it instead.
      const nb = out.find(
        (p) => p.col + p.w === c && p.row <= r && r < p.row + p.h,
      );
      const need = nb ? nb.row + nb.h - r : 0;
      if (nb && need > 1 && fits(r, c, 1, need)) {
        let have = 0;
        for (const t of queue) {
          const [tw, th] = want(t);
          if (tw === 1) have += th;
        }
        if (have < need) {
          for (let y = r; y < r + need; y++) (open[y] ??= [])[c] = true;
          continue;
        }
      }
    }
    const [item] = queue.splice(i, 1);
    for (let y = r; y < r + h; y++)
      for (let x = c; x < c + w; x++) (taken[y] ??= [])[x] = true;
    out.push({ item: item!, col: c, row: r, w, h });
  }
  if (growDown) {
    // The grouped wall keeps every tile its full height (a hero cut to one
    // row near a family's end scaled Sheet to 31 %) and closes the open
    // cells around the last tall tiles instead: the tile above an open cell
    // grows down into it, else the tile beside it widens into it.
    const bottom = Math.max(0, ...out.map((p) => p.row + p.h));
    const mark = (y0: number, y1: number, x0: number, x1: number) => {
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) (taken[y] ??= [])[x] = true;
    };
    open.length = 0;
    for (let changed = true; changed; ) {
      changed = false;
      for (let y = 0; y < bottom; y++)
        for (let x = 0; x < cols; x++) {
          if (!free(y, x)) continue;
          const side = out.find(
            (p) =>
              (p.col + p.w === x || p.col === x + 1) &&
              p.row <= y &&
              y < p.row + p.h &&
              fits(p.row, x, 1, p.h),
          );
          if (side) {
            mark(side.row, side.row + side.h, x, x + 1);
            if (side.col === x + 1) side.col = x;
            side.w += 1;
            changed = true;
            continue;
          }
          const up = out.find(
            (p) =>
              p.row + p.h === y &&
              p.col <= x &&
              x < p.col + p.w &&
              canGrow(p) &&
              fits(y, p.col, p.w, 1),
          );
          if (up) {
            mark(y, y + 1, up.col, up.col + up.w);
            up.h += 1;
            changed = true;
            continue;
          }
        }
    }
    return out.sort((a, b) => a.row - b.row || a.col - b.col);
  }
  // The wall ends at the row its first free cell is in: a tall or big tile
  // placed near the end would otherwise hang below it and leave the cells
  // beside it open. It keeps its width and gives up the rows below.
  advance();
  const end = c === 0 ? r : r + 1;
  for (const p of out) p.h = Math.max(1, Math.min(p.h, end - p.row));
  // The last row ends flush: its last tile takes the cells after it, so the
  // wall never closes on an empty cell (a hole at 1440 and 1728).
  const last = out
    .filter((p) => p.row + p.h === end)
    .sort((a, b) => a.col - b.col);
  const tail = last[last.length - 1];
  if (tail) {
    let k = 0;
    while (tail.col + tail.w + k < cols && free(end - 1, tail.col + tail.w + k))
      k++;
    if (k && fits(tail.row, tail.col + tail.w, k, tail.h)) {
      for (let y = tail.row; y < tail.row + tail.h; y++)
        for (let x = tail.col + tail.w; x < tail.col + tail.w + k; x++)
          (taken[y] ??= [])[x] = true;
      tail.w += k;
    }
  }
  return out.sort((a, b) => a.row - b.row || a.col - b.col);
}

/** Empty cells above the last row: the holes a reader sees in the wall. */
export function holes(
  placed: readonly Placed<unknown>[],
  cols: number,
): number {
  if (!placed.length) return 0;
  const rows = Math.max(...placed.map((p) => p.row + p.h));
  let used = 0;
  for (const p of placed)
    for (let y = p.row; y < p.row + p.h; y++) if (y < rows - 1) used += p.w;
  return (rows - 1) * cols - used;
}

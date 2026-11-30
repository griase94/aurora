// @vitest-environment node
/**
 * The wall is placed in script (wall/pack.ts): the big tiles spread over the
 * list, first-fit placement, visual order out. Held against the real index,
 * at every column count the wall uses, so a new hero tile cannot open a
 * column-high hole again (the right third stood empty for 5,000 px at 1440).
 */
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildIndex } from "../../apps/docs/src/lib/kit/showcase/plugins/showcase-index";
import {
  holes,
  pack,
  spread,
  SPAN,
  type Shape,
} from "../../apps/docs/src/lib/kit/showcase/wall/pack";
import { ensureKitGen } from "./helpers/ensure-kit-gen";

const REPO = resolve(__dirname, "../..");
ensureKitGen(REPO);
type Item = { id: string; shape: Shape };
const items: Item[] = buildIndex(REPO).entries.map((e) => ({
  id: e.id,
  shape: (e.tileShape ?? (e.signature ? "hero" : "")) as Shape,
}));
const withPattern = [
  ...items.slice(0, 8),
  { id: "pattern", shape: "pattern" as Shape },
  ...items.slice(8),
];
const shapeOf = (i: Item) => i.shape;

describe("the wall's placement", () => {
  it("keeps every tile, once", () => {
    const placed = pack(spread(withPattern, shapeOf), shapeOf, 3);
    expect(placed.map((p) => p.item.id).sort()).toEqual(
      withPattern.map((i) => i.id).sort(),
    );
  });

  for (const cols of [2, 3, 4, 5])
    it(`leaves no hole above the last row at ${cols} columns`, () => {
      const placed = pack(spread(withPattern, shapeOf), shapeOf, cols);
      expect(holes(placed, cols)).toBe(0);
    });

  // The order the pages hand in is not the index order (#/all filters and
  // sorts; Home curates), so the guarantee is held for any order and mix.
  for (const cols of [2, 3, 4, 5])
    it(`leaves no hole for any order of the tiles at ${cols} columns`, () => {
      let seed = 7;
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let run = 0; run < 40; run++) {
        const order = [...withPattern].sort(() => rand() - 0.5);
        const placed = pack(order, shapeOf, cols);
        expect(holes(placed, cols), `run ${run}`).toBe(0);
        expect(placed).toHaveLength(order.length);
      }
    });

  it("fills the gap beside wide tiles at three columns by growing one", () => {
    const wide = Array.from({ length: 9 }, (_, i) => ({
      id: `w${i}`,
      shape: "wide" as Shape,
    }));
    const placed = pack(wide, shapeOf, 3);
    expect(holes(placed, 3)).toBe(0);
    // The gap goes to a neighbour that grows, never to a wide tile squeezed
    // into one cell (its specimen would scale under the floor).
    expect(placed.every((p) => p.w >= 2)).toBe(true);
  });

  it("returns tiles in reading order, so DOM order is visual order", () => {
    const placed = pack(spread(withPattern, shapeOf), shapeOf, 3);
    for (let i = 1; i < placed.length; i++) {
      const a = placed[i - 1]!;
      const b = placed[i]!;
      expect(a.row < b.row || (a.row === b.row && a.col < b.col)).toBe(true);
    }
  });

  it("spreads the big tiles: none of the last six is big", () => {
    const order = spread(withPattern, shapeOf);
    expect(
      order
        .slice(-6)
        .every((i) => SPAN[i.shape][0] === 1 && SPAN[i.shape][1] === 1),
    ).toBe(true);
  });

  // holes() sums widths per row, so an overlap would cancel a hole and a
  // tile past the last column would count as filling one. An occupancy grid
  // sees both.
  function occupancy(
    placed: ReturnType<typeof pack<Item>>,
    cols: number,
  ): string[] {
    const taken = new Map<string, string>();
    const off: string[] = [];
    for (const p of placed) {
      if (p.col < 0 || p.col + p.w > cols || p.row < 0)
        off.push(`${p.item.id} out of bounds at ${p.col},${p.row} w${p.w}`);
      for (let y = p.row; y < p.row + p.h; y++)
        for (let x = p.col; x < p.col + p.w; x++) {
          const k = `${x},${y}`;
          if (taken.has(k))
            off.push(`${p.item.id} overlaps ${taken.get(k)} at ${k}`);
          taken.set(k, p.item.id);
        }
    }
    return off;
  }

  for (const cols of [2, 3, 4, 5])
    it(`never overlaps two tiles or runs past the edge at ${cols} columns`, () => {
      let seed = 11;
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      expect(
        occupancy(pack(spread(withPattern, shapeOf), shapeOf, cols), cols),
      ).toEqual([]);
      for (let run = 0; run < 40; run++) {
        const order = [...withPattern].sort(() => rand() - 0.5);
        expect(
          occupancy(pack(order, shapeOf, cols), cols),
          `run ${run}`,
        ).toEqual([]);
      }
    });

  for (const cols of [2, 3, 4, 5])
    it(`ends the index's wall on a full last row at ${cols} columns`, () => {
      const placed = pack(spread(withPattern, shapeOf), shapeOf, cols);
      const rows = Math.max(...placed.map((p) => p.row + p.h));
      const cells = placed.reduce((n, p) => n + p.w * p.h, 0);
      expect(rows * cols - cells).toBe(0);
    });

  it("keeps a two-column flow row to one height class", () => {
    const placed = pack(
      spread(withPattern, shapeOf),
      shapeOf,
      2,
      () => 1,
      true,
    );
    expect(placed.map((p) => p.item.id).sort()).toEqual(
      withPattern.map((i) => i.id).sort(),
    );
    const rows = new Map<number, Item[]>();
    for (const p of placed)
      rows.set(p.row, [...(rows.get(p.row) ?? []), p.item]);
    for (const [row, tiles] of rows) {
      const w = placed
        .filter((p) => p.row === row)
        .reduce((n, p) => n + p.w, 0);
      expect(w, `row ${row} is full`).toBe(2);
      expect(new Set(tiles.map((t) => t.shape)).size, `row ${row}`).toBe(1);
    }
  });
});

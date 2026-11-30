/**
 * The grouped wall (#/all) packs each family on its own. A family
 * has few small tiles to fill a gap, so the packer closes a gap by widening
 * a neighbour (a column wider shows the same specimen at the same size) and
 * lets only the shapes that are tall to begin with (GROWS) take one row more.
 * A small or wide tile never stretches: round 1 of the review measured
 * row-actions-menu drawn 56 px high in a 1,039 px stage, 5 pct full. Never a
 * narrowed wide tile either (SphaerenBars and Sheet scaled under the 11 px
 * floor at 1728 and 3440). Shapes are the families' own on 14.11.2026, plus
 * shuffles of each so the guard does not depend on the list order.
 */
import { describe, expect, it } from "vitest";
import {
  pack,
  spread,
  GROWS,
  GROW_MAX,
  SPAN,
  type Shape,
} from "../../apps/docs/src/lib/kit/showcase/wall/pack";

const FAMILIES: Record<string, Shape[]> = {
  charts: [
    "poster",
    "hero",
    "hero",
    "poster",
    "hero",
    "poster",
    "hero",
    "hero",
    "",
    "",
    "",
    "",
    "",
    "tall",
    "",
  ],
  fields: [
    "tall",
    "",
    "",
    "tall",
    "",
    "",
    "",
    "tall",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "tall",
  ],
  frames: ["hero", "tall", "hero", "wide", "wide", "wide", "wide", "wide"],
  status: ["", "", "", "", "", "", "", "", ""],
  feedback: [
    "wide",
    "",
    "wide",
    "tall",
    "hero",
    "hero",
    "",
    "",
    "",
    "",
    "tall",
    "wide",
    "poster",
  ],
  data: [
    "tall",
    "tall",
    "wide",
    "wide",
    "hero",
    "hero",
    "tall",
    "hero",
    "wide",
    "tall",
    "hero",
    "hero",
    "",
    "wide",
    "tall",
    "wide",
    "tall",
  ],
  overlays: ["hero", "hero", "hero", "tall", "", "tall", "hero"],
  choice: ["tall", "", "hero", "", ""],
  actions: ["", "", "", "wide", "", "wide", "", "wide"],
  "feedback-14-11": [
    "wide",
    "tall",
    "hero",
    "hero",
    "",
    "",
    "",
    "",
    "wide",
    "",
    "tall",
    "wide",
    "poster",
  ],
};

/** A small deterministic shuffle (mulberry32), so a failure names its seed. */
function shuffled<T>(list: readonly T[], seed: number): T[] {
  let a = seed;
  const rnd = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function check(shapes: Shape[], cols: number) {
  const items = shapes.map((s, i) => ({ i, s }));
  const placed = pack(
    spread(items, (t) => t.s),
    (t) => t.s,
    cols,
    undefined,
    false,
    true,
  );
  const rows = Math.max(...placed.map((p) => p.row + p.h));
  const grid = new Map<string, number>();
  for (const p of placed)
    for (let y = p.row; y < p.row + p.h; y++)
      for (let x = p.col; x < p.col + p.w; x++)
        grid.set(`${y},${x}`, (grid.get(`${y},${x}`) ?? 0) + 1);
  // Every cell holds one tile at most.
  expect([...grid.values()].every((n) => n === 1)).toBe(true);
  // No hole above the family's last row (the last row may end short).
  const holes: string[] = [];
  for (let y = 0; y < rows - 1; y++)
    for (let x = 0; x < cols; x++)
      if (!grid.has(`${y},${x}`)) holes.push(`${y},${x}`);
  expect(holes).toEqual([]);
  // No wide tile narrowed (its specimen would scale under the floor).
  expect(placed.filter((p) => p.w < Math.min(cols, SPAN[p.item.s][0]))).toEqual(
    [],
  );
  // No big tile cut to fewer rows than its shape.
  expect(placed.filter((p) => p.h < SPAN[p.item.s][1])).toEqual([]);
  // A small or wide tile never grows a row; a tall-capable one grows by one
  // row at most. Stretching a one-row specimen to close a gap left tiles
  // that were mostly empty ground.
  expect(
    placed.filter(
      (p) => p.h > SPAN[p.item.s][1] + (GROWS.has(p.item.s) ? GROW_MAX : 0),
    ),
  ).toEqual([]);
}

describe("grouped wall packing", () => {
  for (const [name, shapes] of Object.entries(FAMILIES))
    for (const cols of [2, 3, 4, 5]) {
      it(`${name} at ${cols} columns: no hole, nothing narrowed or stretched`, () => {
        check(shapes, cols);
      });
      it(`${name} at ${cols} columns, in other orders`, () => {
        for (let seed = 1; seed <= 25; seed++)
          check(shuffled(shapes, seed), cols);
      });
    }
});

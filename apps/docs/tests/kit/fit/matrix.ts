/**
 * The sampled matrix of the robustness sweep, and its budget. Pure: no
 * Playwright import, so a unit test (tests/unit/kit-fit-matrix.test.ts) holds
 * it. The browser side is sweep.ts.
 *
 * Five axes: viewport width, container width, text size, theme and pointer.
 * Their full product is 200 cells; a sweep renders a pairwise sample of it,
 * in which every pair of values of two different axes meets in at least one
 * cell. That is the cheapest set that still catches what two settings do
 * together (a narrow container at 200 % text, Dark with a coarse pointer).
 * The sample is deterministic: the same axes give the same cells.
 */

export const VIEWPORTS = [320, 390, 768, 1280, 1920] as const;
export const CONTAINERS_REM = [16, 20, 28, 40, 64] as const;
export const TEXT_SIZES = [100, 200] as const;
export const THEMES = ["Light", "Dark"] as const;
export const POINTERS = ["fine", "coarse"] as const;

/** One render of the matrix. */
export type FitCell = {
  viewport: number;
  /** The width of the box the specimen sits in, in rem at 100 % text. */
  container: number;
  /** Root font size in percent. */
  text: number;
  theme: (typeof THEMES)[number];
  pointer: (typeof POINTERS)[number];
};

/** What one family spec may cost. Guarded by `assertFitBudget`. */
export const FIT_BUDGET = {
  workers: 2,
  seconds: 240,
  rendersPerSpec: 300,
} as const;

const AXES: { [K in keyof FitCell]: readonly FitCell[K][] } = {
  viewport: VIEWPORTS,
  container: CONTAINERS_REM,
  text: TEXT_SIZES,
  theme: THEMES,
  pointer: POINTERS,
};
const KEYS = Object.keys(AXES) as (keyof FitCell)[];

/** The full product of the axes. */
export function fullMatrix(): FitCell[] {
  let cells: Partial<FitCell>[] = [{}];
  for (const key of KEYS)
    cells = cells.flatMap((c) =>
      AXES[key].map((value) => ({ ...c, [key]: value })),
    );
  return cells as FitCell[];
}

/**
 * The pairwise sample of the matrix: greedily the cell that covers the most
 * pairs of axis values not yet covered, first in matrix order on a tie, until
 * every pair is covered.
 */
export function sampledMatrix(): FitCell[] {
  const all = fullMatrix();
  const pairs = (c: FitCell) => {
    const out: string[] = [];
    for (let i = 0; i < KEYS.length; i++)
      for (let j = i + 1; j < KEYS.length; j++)
        out.push(`${KEYS[i]}=${c[KEYS[i]!]}|${KEYS[j]}=${c[KEYS[j]!]}`);
    return out;
  };
  const uncovered = new Set(all.flatMap(pairs));
  const picked: FitCell[] = [];
  while (uncovered.size) {
    let best: FitCell | undefined;
    let bestGain = 0;
    for (const c of all) {
      const gain = pairs(c).filter((p) => uncovered.has(p)).length;
      if (gain > bestGain) {
        best = c;
        bestGain = gain;
      }
    }
    if (!best) break;
    picked.push(best);
    for (const p of pairs(best)) uncovered.delete(p);
  }
  return picked;
}

/** The sample's cells for one pointer kind. */
export function cellsFor(pointer: FitCell["pointer"]): FitCell[] {
  return sampledMatrix().filter((c) => c.pointer === pointer);
}

/**
 * The renders a family spec makes: every story at every sampled cell. Throws
 * when that is over the budget, so a family that picks too many stories fails
 * when its spec loads, not after minutes of rendering.
 */
export function assertFitBudget(
  stories: number,
  cells: number = sampledMatrix().length,
  budget: typeof FIT_BUDGET = FIT_BUDGET,
): number {
  const renders = stories * cells;
  if (renders > budget.rendersPerSpec)
    throw new Error(
      `fit spec renders ${renders} times (${stories} stories x ${cells} cells); the budget is ${budget.rendersPerSpec}. Pick fewer stories or split the family.`,
    );
  return renders;
}

/** Whether the worker count is within the budget. */
export function workersWithinBudget(
  workers: number,
  budget: typeof FIT_BUDGET = FIT_BUDGET,
): boolean {
  return workers <= budget.workers;
}

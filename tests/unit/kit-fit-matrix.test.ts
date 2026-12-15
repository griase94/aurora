// @vitest-environment node
/** The sampled matrix and the budget guard of the robustness sweep (apps/docs/tests/kit/fit). */
import { describe, expect, it } from "vitest";
import {
  FIT_BUDGET,
  assertFitBudget,
  cellsFor,
  fullMatrix,
  sampledMatrix,
  workersWithinBudget,
} from "../../apps/docs/tests/kit/fit/matrix";

describe("the sampled matrix", () => {
  const full = fullMatrix();
  const sample = sampledMatrix();

  it("is a strict sample of the full product", () => {
    expect(full.length).toBe(5 * 5 * 2 * 2 * 2);
    expect(sample.length).toBeLessThan(full.length / 4);
  });

  it("meets every pair of axis values in some cell", () => {
    const keys = ["viewport", "container", "text", "theme", "pointer"] as const;
    const seen = (c: (typeof full)[number]) =>
      keys.flatMap((a, i) =>
        keys.slice(i + 1).map((b) => `${a}=${c[a]}|${b}=${c[b]}`),
      );
    const want = new Set(full.flatMap(seen));
    const got = new Set(sample.flatMap(seen));
    expect([...want].filter((p) => !got.has(p))).toEqual([]);
  });

  it("is the same on every call, and splits by pointer", () => {
    expect(sampledMatrix()).toEqual(sample);
    expect(cellsFor("fine").length + cellsFor("coarse").length).toBe(
      sample.length,
    );
    expect(cellsFor("coarse").every((c) => c.pointer === "coarse")).toBe(true);
  });
});

describe("the budget guard", () => {
  it("holds a family that picks few stories, and refuses too many renders", () => {
    expect(assertFitBudget(2)).toBe(2 * sampledMatrix().length);
    expect(() => assertFitBudget(100)).toThrow(/budget is 300/);
    expect(() => assertFitBudget(3, 101)).toThrow(/303 times/);
  });

  it("allows two workers and no more", () => {
    expect(FIT_BUDGET).toEqual({
      workers: 2,
      seconds: 240,
      rendersPerSpec: 300,
    });
    expect(workersWithinBudget(2)).toBe(true);
    expect(workersWithinBudget(3)).toBe(false);
  });
});

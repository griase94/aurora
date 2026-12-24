// @vitest-environment node
import { describe, expect, it } from "vitest";
import { nearest, sparkOf } from "./spark.js";

const spark = (...args: Parameters<typeof sparkOf>) => {
  const s = sparkOf(...args);
  if (!s) throw new Error("no spark");
  return s;
};

describe("sparkOf", () => {
  it("is nothing without a value", () => {
    expect(sparkOf([])).toBeNull();
    expect(sparkOf([null, undefined, Number.NaN])).toBeNull();
  });

  it("spreads the items over the width and names the extremes", () => {
    const s = spark([10, 30, 20]);
    expect(s.points.map((p) => p.x)).toEqual([0, 50, 100]);
    expect([s.lowest.index, s.highest.index, s.last.index]).toEqual([0, 1, 2]);
    expect(s.line.match(/M/g)).toHaveLength(1);
    expect(s.zero).toBeNull();
  });

  it("fits the scale with room, and never past a zero the data does not cross", () => {
    const fitted = spark([10, 30, 20]);
    expect(fitted.highest.y).toBeGreaterThan(0);
    expect(fitted.lowest.y).toBeLessThan(100);
    expect(spark([0, 5, 10]).lowest.y).toBe(100);
    expect(spark([0, -5, -10]).highest.y).toBe(0);
  });

  it("starts at zero when asked, on either side of it", () => {
    const up = spark([50, 75, 100], "zero");
    expect(up.points.map((p) => p.y)).toEqual([50, 25, 0]);
    expect(up.area).toMatch(/^M0 100/);
    const down = spark([-50, -75, -100], "zero");
    expect(down.points.map((p) => p.y)).toEqual([50, 75, 100]);
    expect(down.area).toMatch(/^M0 0/);
  });

  it("marks zero only where the values cross it, and hangs the area on it", () => {
    const s = spark([-10, 0, 10]);
    expect(s.zero).toBe(50);
    expect(s.area).toMatch(/^M0 50/);
  });

  it("fills the layer towards zero, so a deeper shortfall has more of it", () => {
    expect(spark([-10, -30, -20]).area).toMatch(/^M0 0L.*L100 0Z$/);
    expect(spark([10, 30, 20]).area).toMatch(/^M0 100L.*L100 100Z$/);
  });

  it("takes what adding fractions leaves behind for a flat series", () => {
    const s = spark([0.3, 0.1 + 0.2, 0.3]);
    expect(s.flat).toBe(true);
    expect(s.points.map((p) => p.y)).toEqual([50, 50, 50]);
    expect(spark([0.3, 0.31, 0.3]).flat).toBe(false);
  });

  it("draws a flat series in the middle, and zeros on the ground", () => {
    expect(spark([7, 7, 7]).points.map((p) => p.y)).toEqual([50, 50, 50]);
    expect(spark([0, 0, 0], "zero").last.y).toBe(100);
  });

  it("leaves a gap where a value is missing, and keeps a point between two gaps", () => {
    const s = spark([1, 2, null, 3, null, 4, 5]);
    expect(s.line.match(/M/g)).toHaveLength(2);
    expect(s.area.match(/Z/g)).toHaveLength(2);
    expect(s.lone.map((p) => p.index)).toEqual([3]);
    expect(s.missing).toBe(2);
  });

  it("joins two values like any others, and has no line for one", () => {
    const two = spark([1, 2]);
    expect(two.line).toMatch(/^M0 [\d.]+L100 [\d.]+$/);
    expect(two.area).toMatch(/^M0 100L.*L100 100Z$/);
    expect(two.lone).toEqual([]);
    const one = spark([5]);
    expect(one.line).toBe("");
    expect(one.lone).toEqual([one.last]);
  });
});

describe("nearest", () => {
  it("finds the point closest in time", () => {
    const { points } = spark([1, null, 3, 4, 5]);
    expect(nearest(points, -5).index).toBe(0);
    expect(nearest(points, 30).index).toBe(2);
    expect(nearest(points, 400).index).toBe(4);
  });
});

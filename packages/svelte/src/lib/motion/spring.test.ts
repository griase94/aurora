// @vitest-environment node
import { describe, it, expect } from "vitest";
import { dampingRatio, springAt, springCss, SPRING_SNAPPY } from "./spring";

describe("springCss", () => {
  it("returns a linear() easing that starts at 0 and ends at exactly 1", () => {
    const { easing } = springCss(SPRING_SNAPPY);
    expect(easing.startsWith("linear(0,")).toBe(true);
    expect(easing.endsWith(", 1)")).toBe(true);
  });

  it("an underdamped spring (380/32) overshoots, but by at most 6%", () => {
    const { peak } = springCss({ stiffness: 380, damping: 32 });
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThanOrEqual(1.06);
  });

  it("a critically damped spring never overshoots", () => {
    const o = { stiffness: 400, damping: 40 };
    expect(dampingRatio(o)).toBe(1);
    expect(springCss(o).peak).toBe(1);
  });

  it("an overdamped spring never overshoots and still reaches 1", () => {
    const o = { stiffness: 300, damping: 60 };
    expect(springCss(o).peak).toBe(1);
    expect(springAt(o, 3)).toBeCloseTo(1, 3);
  });

  it("takes longer to settle the less it is damped (ζ 0.8 → 0.5 → 0.3)", () => {
    const k = 400; // ω0 = 20; damping = 2·ζ·ω0
    const ms = [0.8, 0.5, 0.3].map(
      (z) => springCss({ stiffness: k, damping: 2 * z * 20 }).ms,
    );
    expect(ms[0]).toBeLessThan(ms[1]!);
    expect(ms[1]).toBeLessThan(ms[2]!);
  });

  it("honours `samples` as the number of segments", () => {
    const { easing } = springCss({ ...SPRING_SNAPPY, samples: 8 });
    expect(easing.split(",").length).toBe(9);
  });

  it("rejects non-positive physics instead of emitting NaN stops", () => {
    expect(() => springCss({ stiffness: 0, damping: 10 })).toThrow(RangeError);
  });
});

// @vitest-environment node
import { describe, expect, it } from "vitest";
import { judge, readDelta } from "./reading.js";

describe("readDelta", () => {
  it("reads a rise and a fall as a share of what was", () => {
    expect(readDelta({ value: 120, previous: 100 })).toEqual({
      direction: "up",
      exact: false,
      amount: 20,
      share: 0.2,
    });
    expect(readDelta({ value: 75, previous: 100 })).toEqual({
      direction: "down",
      exact: false,
      amount: 25,
      share: 0.25,
    });
  });

  it("has no share from zero, from below zero, or for a change alone", () => {
    expect(readDelta({ value: 50, previous: 0 })).toMatchObject({
      direction: "up",
      share: null,
    });
    expect(readDelta({ value: 50, previous: -100 })).toEqual({
      direction: "up",
      exact: false,
      amount: 150,
      share: null,
    });
    expect(readDelta({ change: -3 })).toEqual({
      direction: "down",
      exact: false,
      amount: 3,
      share: null,
    });
  });

  it("has no share once the figure has crossed zero", () => {
    expect(readDelta({ value: -50, previous: 100 })).toMatchObject({
      direction: "down",
      amount: 150,
      share: null,
    });
    expect(readDelta({ value: 0, previous: 100 })?.share).toBe(1);
  });

  it("takes what adding fractions leaves behind for no movement", () => {
    for (const measure of ["percent", "amount", "both"] as const)
      expect(
        readDelta({ value: 0.1 + 0.2, previous: 0.3 }, measure),
      ).toMatchObject({ direction: "level", exact: true });
    // From below zero there is no share to hide behind.
    expect(
      readDelta({ value: -0.3, previous: -(0.1 + 0.2) }, "amount")?.exact,
    ).toBe(true);
    // One cent in ten million is a movement.
    expect(
      readDelta({ value: 10_000_000.01, previous: 10_000_000 }, "amount")
        ?.direction,
    ).toBe("up");
  });

  it("is level where the amount prints as zero does", () => {
    const whole = (n: number) => `€${Math.round(n)}`;
    const cents = { value: 1000.4, previous: 1000 };
    for (const measure of ["amount", "both"] as const)
      expect(readDelta(cents, measure, whole)).toMatchObject({
        direction: "level",
        exact: false,
      });
    expect(readDelta(cents, "amount")?.direction).toBe("up");
    expect(readDelta({ change: 0.4 }, "percent", whole)?.direction).toBe(
      "level",
    );
  });

  it("reads nothing from a figure that is none", () => {
    for (const none of [NaN, Infinity, -Infinity]) {
      expect(readDelta({ value: none, previous: 1 })).toBeNull();
      expect(readDelta({ value: 1, previous: none })).toBeNull();
      expect(readDelta({ change: none })).toBeNull();
    }
    expect(readDelta({ value: Infinity, previous: Infinity })).toBeNull();
    expect(readDelta({ value: 1 })).toBeNull();
  });

  it("is level under half a percent, unless the amount is told", () => {
    const small = { value: 100_400, previous: 100_000 };
    expect(readDelta(small)).toMatchObject({
      direction: "level",
      exact: false,
    });
    expect(readDelta(small, "both")?.direction).toBe("up");
    expect(readDelta(small, "amount")?.direction).toBe("up");
    expect(readDelta({ value: 1005, previous: 1000 })?.direction).toBe("up");
    for (const figure of [7, 0])
      expect(
        readDelta({ value: figure, previous: figure }, "amount"),
      ).toMatchObject({ direction: "level", exact: true });
  });
});

describe("judge", () => {
  it("says nothing unless the caller named the good direction", () => {
    expect(judge("up", "neither")).toBeUndefined();
    expect(judge("level", "up")).toBeUndefined();
    expect(judge("up", "up")).toBe("good");
    expect(judge("down", "up")).toBe("bad");
    expect(judge("down", "down")).toBe("good");
  });
});

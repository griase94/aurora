// @vitest-environment node
import { describe, expect, it } from "vitest";
import { judge, readDelta } from "./reading.js";

describe("readDelta", () => {
  it("reads a rise and a fall as a share of what was", () => {
    expect(readDelta({ value: 120, previous: 100 })).toEqual({
      direction: "up",
      amount: 20,
      share: 0.2,
    });
    expect(readDelta({ value: 75, previous: 100 })).toEqual({
      direction: "down",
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
      amount: 150,
      share: null,
    });
    expect(readDelta({ change: -3 })).toEqual({
      direction: "down",
      amount: 3,
      share: null,
    });
  });

  it("is level under half a percent, unless the amount is asked for", () => {
    const small = { value: 100_400, previous: 100_000 };
    expect(readDelta(small).direction).toBe("level");
    expect(readDelta(small, "both").direction).toBe("level");
    expect(readDelta(small, "amount").direction).toBe("up");
    expect(readDelta({ value: 1005, previous: 1000 }).direction).toBe("up");
    expect(readDelta({ value: 7, previous: 7 }, "amount").direction).toBe(
      "level",
    );
    expect(readDelta({ value: 0, previous: 0 }).direction).toBe("level");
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

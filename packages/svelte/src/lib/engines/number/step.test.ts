import { describe, expect, it } from "vitest";
import {
  clampNumber,
  fractionDigits,
  numberProblem,
  stepNumber,
} from "./step.js";

describe("stepNumber", () => {
  it("never shows a float error", () => {
    let value: number | null = null;
    for (let i = 0; i < 100; i++)
      value = stepNumber(value, 0.05, { step: 0.05 });
    expect(value).toBe(5);
    expect(stepNumber(0.1, 0.2, {})).toBe(0.3);
    expect(stepNumber(1.1, -0.1, {})).toBe(1);
  });

  it("starts an empty field from zero, inside the bounds", () => {
    expect(stepNumber(null, 1, { min: 0 })).toBe(1);
    expect(stepNumber(null, -1, { min: 0 })).toBe(0);
    expect(stepNumber(null, -1, {})).toBe(-1);
    expect(stepNumber(null, 1, { min: 5 })).toBe(5);
    expect(stepNumber(null, 1, { max: -5 })).toBe(-5);
  });

  it("goes to the next step from between two", () => {
    expect(stepNumber(1.3, 0.5, { step: 0.5 })).toBe(1.5);
    expect(stepNumber(1.3, -0.5, { step: 0.5 })).toBe(1);
    expect(stepNumber(4, 3, { min: 1, step: 3 })).toBe(7);
    expect(stepNumber(5, 3, { min: 1, step: 3 })).toBe(7);
  });

  it("keeps the fraction without a grid", () => {
    expect(stepNumber(1.5, 1, {})).toBe(2.5);
  });

  it("holds at a bound", () => {
    expect(stepNumber(10, 1, { max: 10 })).toBe(10);
    expect(stepNumber(9, 3, { min: 0, max: 10, step: 3 })).toBe(9);
    expect(stepNumber(-10, -1, { min: -10 })).toBe(-10);
    expect(stepNumber(3, 10, { min: 0, max: 10, step: 1 })).toBe(10);
  });
});

describe("clampNumber", () => {
  it("gives the nearest allowed value", () => {
    expect(clampNumber(14, { min: 0, max: 10 })).toBe(10);
    expect(clampNumber(-1, { min: 0, max: 10 })).toBe(0);
    expect(clampNumber(14, { min: 0, max: 10, step: 4 })).toBe(8);
    expect(clampNumber(1.13, { step: 0.25 })).toBe(1.25);
    expect(clampNumber(-1.13, { step: 0.25 })).toBe(-1.25);
    expect(clampNumber(1.5, {})).toBe(1.5);
    expect(Object.is(clampNumber(-0.1, { step: 1 }), 0)).toBe(true);
  });
});

describe("numberProblem", () => {
  it("names the first thing wrong", () => {
    expect(numberProblem(-1, { min: 0 })).toBe("rangeUnderflow");
    expect(numberProblem(11, { max: 10 })).toBe("rangeOverflow");
    expect(numberProblem(1.3, { step: 0.5 })).toBe("stepMismatch");
    expect(numberProblem(0.3, { step: 0.1 })).toBeNull();
    expect(numberProblem(0.1 + 0.2, { step: 0.1 })).toBeNull();
    expect(numberProblem(10, { min: 0, max: 10, step: 4 })).toBe(
      "stepMismatch",
    );
    expect(numberProblem(5, {})).toBeNull();
  });
});

describe("fractionDigits", () => {
  it("counts what a number needs", () => {
    expect([1, 0.25, 1e-7, 1.5e-7, 1e21].map(fractionDigits)).toEqual([
      0, 2, 7, 8, 0,
    ]);
  });
});

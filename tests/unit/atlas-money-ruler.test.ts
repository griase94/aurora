import { describe, expect, it } from "vitest";
import { rulerCents } from "../../apps/docs/src/lib/kit/showcase/instruments/ruler-parse";

describe("money ruler input", () => {
  it.each([
    ["12,345"],
    ["1,234"],
    ["1,234,567"],
    ["0,005"],
    ["0.005"],
    ["1.234.56"],
    ["12a"],
    ["1e3"],
    [""],
    // Past nine integer digits, and past what a float holds exactly.
    ["1.000.000.000"],
    ["99999999999999,99"],
    ["90071992547409,93"],
  ])("refuses %s instead of re-reading it", (raw) => {
    expect(rulerCents(raw)).toBeNull();
  });

  it.each([
    ["1,234.50", 123450],
    ["1.234,5", 123450],
    ["−23,8", -2380],
    ["-1234,5", -123450],
    ["23,80 €", 2380],
    ["1.234", 123400],
    ["12.5", 1250],
    ["1 234,50", 123450],
    ["12,", 1200],
    ["0,5", 50],
    ["999.999.999,99", 99_999_999_999],
  ])("reads %s as %i cents", (raw, cents) => {
    expect(rulerCents(raw)).toBe(cents);
  });
});

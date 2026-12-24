// @vitest-environment node
import { describe, expect, it } from "vitest";
import { courseOf, fitOf, saysState, summaryIndex, type CourseOptions, type StepState } from "./steps.js";

const KEYS = ["a", "b", "c", "d"];
const course = (options: Partial<CourseOptions<string, string>>) =>
  courseOf(KEYS, { getKey: (k) => k, value: null, ...options });
const states = (options: Partial<CourseOptions<string, string>>) => course(options).map((s) => s.state);
const reachable = (options: Partial<CourseOptions<string, string>>) =>
  course(options)
    .filter((s) => s.reachable)
    .map((s) => s.key);
/** One step's state, whatever the order says. */
const told = (key: string, state: StepState) => (k: string) => (k === key ? state : undefined);

describe("courseOf", () => {
  it("is done before the current step and upcoming after it", () => {
    expect(states({ value: "c" })).toEqual(["done", "done", "current", "upcoming"]);
    expect(course({ value: "c" }).map((s) => s.current)).toEqual([false, false, true, false]);
  });

  it("has not begun without a value, or with one that is no step", () => {
    for (const value of [null, "x"]) {
      expect(states({ value })).toEqual(Array(4).fill("upcoming"));
      expect(course({ value }).some((s) => s.current)).toBe(false);
    }
  });

  it("is done as a whole with complete, whatever the value", () => {
    expect(states({ value: "b", complete: true })).toEqual(Array(4).fill("done"));
    expect(course({ value: "b", complete: true }).some((s) => s.current)).toBe(false);
  });

  it("lets getState win over the order, and keeps the place", () => {
    const steps = course({ value: "b", getState: told("b", "blocked") });
    expect(steps.map((s) => s.state)).toEqual(["done", "blocked", "upcoming", "upcoming"]);
    expect(steps[1]!.current).toBe(true);
    expect(states({ value: null, complete: true, getState: told("c", "skipped") })[2]).toBe("skipped");
  });

  it("takes the current step from value alone", () => {
    expect(states({ value: "b", getState: told("d", "current") })).toEqual(["done", "current", "upcoming", "upcoming"]);
  });
});

describe("reach", () => {
  it("leads back to where the course has been, not ahead", () => {
    expect(reachable({ value: "b" })).toEqual(["a", "b"]);
    expect(reachable({ value: null })).toEqual([]);
    expect(reachable({ complete: true })).toEqual(KEYS);
  });

  it("includes an earlier step that is blocked, and a later one that is done", () => {
    expect(reachable({ value: "b", getState: told("a", "blocked") })).toEqual(["a", "b"]);
    expect(reachable({ value: "b", getState: told("d", "done") })).toEqual(["a", "b", "d"]);
  });

  it("is every step with all", () => {
    expect(reachable({ value: null, reach: "all" })).toEqual(KEYS);
  });
});

describe("the words", () => {
  it("shows the state that asks for something, and no other", () => {
    expect((["blocked", "failed", "stopped", "skipped"] as const).every(saysState)).toBe(true);
    expect((["done", "current", "upcoming"] as const).some(saysState)).toBe(false);
  });

  it("speaks for the current step, else for the end or the start", () => {
    expect(summaryIndex(course({ value: "c" }), false)).toBe(2);
    expect(summaryIndex(course({ complete: true }), true)).toBe(3);
    expect(summaryIndex(course({}), false)).toBe(0);
  });
});

describe("fitOf", () => {
  it("takes the narrow column when every label holds in two lines", () => {
    expect(fitOf(["Check receipts", "Confirm balances", "Close the month"])).toBe("3-9");
    expect(fitOf(["One"])).toBe("2-9");
  });

  it("takes the wide column for a longer word", () => {
    expect(fitOf(["Kontostände bestätigen", "Belege vollständig erfassen", "Jahresabschluss buchen"])).toBe("3-12");
    expect(fitOf(["Reisekostenabrechnung senden", "Prüfen"])).toBe("2-12");
  });

  it("stays upright from five steps on, or when a label needs a third line", () => {
    expect(fitOf(["1", "2", "3", "4"])).toBe("4-9");
    expect(fitOf(["1", "2", "3", "4", "5"])).toBe("never");
    expect(fitOf(["Zuwendungsbestätigungen prüfen", "Senden"])).toBe("never");
    expect(fitOf(["Collect every receipt of the quarter and have it signed", "Send"])).toBe("never");
  });
});

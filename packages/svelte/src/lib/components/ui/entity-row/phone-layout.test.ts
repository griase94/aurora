/** The steps in which a name says how long its longest word is. */
import { describe, expect, it } from "vitest";
import { longWord } from "./phone-layout.js";

describe("longWord", () => {
  it("names the step of the longest word", () => {
    expect(longWord("Verein".padEnd(12, "x"))).toBeUndefined();
    expect(longWord("x".repeat(13))).toBe("13");
    expect(longWord("x".repeat(15))).toBe("13");
    expect(longWord("x".repeat(16))).toBe("16");
    expect(longWord("x".repeat(19))).toBe("16");
    expect(longWord("x".repeat(20))).toBe("20");
    expect(longWord("Veranstaltungstechnik Hinterholzer")).toBe("20");
  });

  it("counts words, not the name", () => {
    expect(longWord("Alte Halle am Hof im Tal")).toBeUndefined();
    expect(longWord("")).toBeUndefined();
  });

  it("ends a word at its own hyphen, where the name wraps anyway", () => {
    expect(longWord("Vereinsheim-Renovierung")).toBeUndefined();
    expect(longWord("Weihnachtsmarkt-Stand")).toBe("13");
  });
});

import type { Snippet } from "svelte";
import { describe, expect, it } from "vitest";
import { restContent, restPlace, type FieldLineContent, type FieldLineTone } from "./field-line.js";

const rest = (() => {}) as unknown as Snippet;
const voice = (tone: FieldLineTone): FieldLineContent => ({ key: "v", tone, text: "Says something." });

describe("restPlace: where a field's resting row stands", () => {
  it("in the line while the line is silent", () => {
    expect(restPlace(null, false, rest)).toBe("line");
  });

  it("steps aside for a sentence, and stands after a problem: it is the way out", () => {
    expect(restPlace(voice("idle"), false, rest)).toBeNull();
    expect(restPlace(voice("success"), false, rest)).toBeNull();
    expect(restPlace(voice("critical"), false, rest)).toBe("after");
    expect(restPlace(voice("warn"), false, rest)).toBe("after");
  });

  it("beside a hint always after it, whatever sentence the line says", () => {
    for (const v of [null, voice("idle"), voice("critical")]) expect(restPlace(v, true, rest)).toBe("after");
  });

  it("steps aside for the field's own chips: one row of chips at a time", () => {
    const chips: FieldLineContent = { key: "c", tone: "warn", snippet: rest };
    expect(restPlace(chips, false, rest)).toBeNull();
    expect(restPlace(chips, true, rest)).toBeNull();
  });

  it("nowhere without a row", () => {
    expect(restPlace(null, false, null)).toBeNull();
    expect(restPlace(null, true, undefined)).toBeNull();
  });

  it("adds nothing to the field's description", () => {
    expect(restContent(rest)).toMatchObject({ snippet: rest, describe: "" });
  });
});

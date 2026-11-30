// @vitest-environment node
import { describe, expect, it } from "vitest";
import { highlightParts, highlightSpans } from "@aurora/svelte/list-query";
import { tokenize } from "@aurora/svelte/query";

const marked = (text: string, q: string) =>
  highlightParts(text, tokenize(q))
    .filter((p) => p.match)
    .map((p) => p.text);

describe("highlight", () => {
  it("marks the source span behind a folded match", () => {
    expect(marked("Anna Müller", "muller")).toEqual(["Müller"]);
    expect(marked("Anna Müller", "Mueller")).toEqual(["Müller"]);
    expect(marked("Hans Mueller", "mul")).toEqual(["Muel"]);
    expect(marked("Weiß", "weiss")).toEqual(["Weiß"]);
  });

  it("marks every occurrence of every word and merges overlaps", () => {
    expect(marked("Anna Annabell", "anna")).toEqual(["Anna", "Anna"]);
    expect(highlightSpans("Müllermüller", tokenize("muller ler"))).toEqual([
      [0, 12],
    ]);
  });

  it("does not mark one-letter words or non-text readings", () => {
    expect(marked("Anna", "a")).toEqual([]);
    expect(marked("Betrag 12,50 €", "12,50")).toEqual(["12,50"]);
    expect(marked("Betrag 12,50 €", ">10")).toEqual([]);
  });

  it("returns the whole text unmarked when nothing matches", () => {
    expect(highlightParts("Anna", tokenize("berta"))).toEqual([
      { text: "Anna", match: false },
    ]);
    expect(highlightParts("", tokenize("x"))).toEqual([]);
  });

  it("keeps the text intact: the parts join back to the source", () => {
    const text = "Frühschoppen – Brezn für Groß und Klein";
    const parts = highlightParts(text, tokenize("fruh gross brezn"));
    expect(parts.map((p) => p.text).join("")).toBe(text);
    expect(parts.filter((p) => p.match).map((p) => p.text)).toEqual([
      "Früh",
      "Brezn",
      "Groß",
    ]);
  });
});

// @vitest-environment node
import { describe, expect, it } from "vitest";
import { foldDe, foldWithMap, searchTextOf } from "@aurora/svelte/query";
import { createRng } from "../../../apps/docs/src/lib/kit/fixtures/list-query/prng.js";

describe("foldDe", () => {
  it("folds Müller, Mueller and Muller to one key", () => {
    expect(foldDe("Müller")).toBe("muller");
    expect(foldDe("Mueller")).toBe("muller");
    expect(foldDe("Muller")).toBe("muller");
    expect(foldDe("MÜLLER")).toBe("muller");
  });

  it("folds ß and the capital sharp s to ss", () => {
    expect(foldDe("Straße")).toBe("strasse");
    expect(foldDe("STRAẞE")).toBe("strasse");
    expect(foldDe("Weiß")).toBe(foldDe("Weiss"));
  });

  it("folds ä/ae, ö/oe, ü/ue alike", () => {
    expect(foldDe("Bärbel")).toBe(foldDe("Baerbel"));
    expect(foldDe("Böhm")).toBe(foldDe("Boehm"));
    expect(foldDe("Öztürk")).toBe(foldDe("Oeztuerk"));
  });

  it("strips accents and folds the letters NFKD keeps (unaccent's answers)", () => {
    expect(foldDe("Renée")).toBe("renee");
    expect(foldDe("Çelik")).toBe("celik");
    expect(foldDe("Dąbrowski")).toBe("dabrowski");
    expect(foldDe("Ångström")).toBe("angstrom");
    expect(foldDe("Nørgaard")).toBe("norgaard");
    expect(foldDe("Łukasz")).toBe("lukasz");
    expect(foldDe("Œuvre")).toBe("ouvre");
  });

  it("folds typographic dashes and quotes the way unaccent does", () => {
    expect(foldDe("Miete – Oktober")).toBe("miete - oktober");
    expect(foldDe("O’Brien")).toBe("o'brien");
  });

  it("strips combining marks typed as separate characters", () => {
    expect(foldDe("Müller")).toBe("muller");
  });

  it("pins the accepted digraph over-match: Manuel folds to manul", () => {
    expect(foldDe("Manuel")).toBe("manul");
    expect(foldDe("Michael")).toBe("michal");
    expect(foldDe("Zoë")).toBe(foldDe("Zoe"));
  });

  it("folds null, undefined and the empty string to the empty string", () => {
    expect(foldDe(null)).toBe("");
    expect(foldDe(undefined)).toBe("");
    expect(foldDe("")).toBe("");
  });
});

describe("searchTextOf", () => {
  it("joins the fields by one space with nulls as empty, then folds", () => {
    expect(searchTextOf(["Anna", "Müller", null, "089 1"])).toBe(
      "anna muller  089 1",
    );
  });
});

describe("foldWithMap", () => {
  const ALPHABET = [..."aeouAEOUßẞäöüÄÖÜéèçøŁæ–’ xMn-.", "é", "ü"];

  it("always produces the same folded text as foldDe (property)", () => {
    const rng = createRng(7);
    for (let i = 0; i < 2000; i++) {
      let s = "";
      const len = rng.int(0, 14);
      for (let j = 0; j < len; j++) s += rng.pick(ALPHABET);
      const map = foldWithMap(s);
      expect(map.folded).toBe(foldDe(s));
      expect(map.start).toHaveLength(map.folded.length);
      expect(map.end).toHaveLength(map.folded.length);
      for (let k = 0; k < map.folded.length; k++) {
        expect(map.start[k]).toBeLessThan(map.end[k]!);
        expect(map.end[k]).toBeLessThanOrEqual(s.length);
      }
    }
  });

  it("maps a digraph's one output letter to both source letters", () => {
    const map = foldWithMap("Mueller");
    expect(map.folded).toBe("muller");
    expect([map.start[1], map.end[1]]).toEqual([1, 3]);
  });

  it("maps ß's two output letters to the one source letter", () => {
    const map = foldWithMap("Fuß");
    expect(map.folded).toBe("fuss");
    expect([map.start[2], map.end[2], map.start[3], map.end[3]]).toEqual([
      2, 3, 2, 3,
    ]);
  });
});

// @vitest-environment node
import { describe, expect, it } from "vitest";
import { atLeast, scopeHint, tierFor } from "@aurora/svelte/list-query";
import { AUSLAGEN_DEF, MEMBER_DEF } from "./match-table.js";
import { LEDGER_DEF } from "./defs.js";

describe("tierFor", () => {
  const plain = {};
  it.each([
    [0, "quiet"],
    [9, "quiet"],
    [10, "search"],
    [39, "search"],
    [40, "facets"],
    [199, "facets"],
    [200, "full"],
    [5000, "full"],
  ] as const)("%i rows -> %s", (n, tier) => {
    expect(tierFor(n, plain)).toBe(tier);
  });

  it("promotes a list with views to full once it is past quiet", () => {
    const views = { views: [{ id: "v", label: "V", params: "" }] };
    expect(tierFor(5, views)).toBe("quiet");
    expect(tierFor(10, views)).toBe("full");
  });

  it("lets a def force its tier", () => {
    expect(tierFor(3, { tier: "facets" })).toBe("facets");
  });

  it("orders tiers", () => {
    expect(atLeast("full", "facets")).toBe(true);
    expect(atLeast("search", "facets")).toBe(false);
  });
});

describe("scopeHint", () => {
  it("names the declared fields once each, in order", () => {
    expect(scopeHint(MEMBER_DEF)).toBe("Name, E-Mail, Telefon");
  });

  it.each([MEMBER_DEF, AUSLAGEN_DEF, LEDGER_DEF])(
    "never names a field the search does not look in ($key)",
    (def) => {
      const declared = new Set(def.search!.fields.map((f) => f.label));
      for (const label of scopeHint(def).split(", ")) {
        expect(declared.has(label), label).toBe(true);
      }
    },
  );

  it("is empty for a list without search", () => {
    expect(scopeHint({})).toBe("");
  });
});

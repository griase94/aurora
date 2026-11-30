// @vitest-environment node
/**
 * Start/Choose a component finds every component by its name:
 * "date" used to return SelectionBar and PageHeader but not DateField,
 * because DateField has no task row and the list of components without one
 * hid during a search.
 */
import { describe, expect, it, vi } from "vitest";

// The monorepo's index, which reads the reference app (KIT_APP_ROOT,
// apps/docs/scripts/kit-roots.ts): set before the generators load.
vi.hoisted(() => {
  process.env["KIT_APP_ROOT"] ??= new URL("../..", import.meta.url).pathname;
});
import { kitTargets } from "../../apps/docs/scripts/kit-gen";
import {
  chooseMissing,
  chooseRows,
  componentFacts,
} from "../../apps/docs/scripts/kit-index";
import {
  filterMissing,
  filterRows,
  marked,
  matchRows,
  nameMatches,
  rowText,
} from "../../apps/docs/src/lib/kit/start/choose-search";

describe("Choose a component search", () => {
  // Built from the generator at HEAD, the way kit-index.test.ts does: the
  // generated/ folder is gitignored and does not exist on a fresh CI checkout.
  const components = componentFacts(kitTargets(), []);
  const rows = chooseRows(components);
  const missing = chooseMissing(components, rows);
  const kit = { components };
  const names = components.map((c) => c.name);

  it("every kit.json component is found by its own name", () => {
    const lost = kit.components
      .filter(
        (c) => c.group !== "Patterns" && !c.title?.startsWith("Patterns/"),
      )
      .filter(
        (c) =>
          !filterRows(rows, c.name).some((r) => r.component === c.name) &&
          !filterMissing(missing, c.name).some((m) => m.component === c.name),
      )
      .map((c) => c.name);
    expect(lost).toEqual([]);
  });

  it("a word of a name finds the component, accents folded", () => {
    expect(nameMatches(names, "date")[0]).toBe("DateField");
    expect(nameMatches(names, "datefield")).toEqual(["DateField"]);
    expect(filterRows(rows, "  ").length).toBe(rows.length);
  });

  // Every word must match, in any order, at the start of a word,
  // and a hit must be visible (critique B, Minor 1).
  it("every query word matches, in any order, at a word start", () => {
    const comps = (q: string) => [
      ...new Set(filterRows(rows, q).map((r) => r.component)),
    ];
    expect(comps("field date").length).toBeGreaterThan(0);
    expect(comps("field date")).toEqual(comps("date field"));
    // Word starts, not substrings: nothing reaches "date" through "update".
    // A prefix still matches while typing ("conf" → "confirm"), so PageHeader's
    // visible "Dateien" stays a hit; the name block puts DateField first.
    for (const r of filterRows(rows, "date")) {
      const m = matchRows([r], "date")[0]!;
      const visible = rowText(r);
      expect(
        m.viaPurpose || /(^|[^a-z0-9])date/.test(visible),
        `${r.component}: ${r.intent}`,
      ).toBe(true);
    }
  });

  it("a purpose-only hit is flagged so the page can show the sentence", () => {
    for (const m of matchRows(rows, "date").filter((x) => x.viaPurpose)) {
      expect(marked(m.row.purpose ?? "", "date").some((p) => p.mark)).toBe(
        true,
      );
    }
  });

  // Critique A: a destructive flow must reach a confirm.
  it("'irreversible' and 'delete' reach ConfirmDialog", () => {
    const comps = (q: string) => filterRows(rows, q).map((r) => r.component);
    expect(comps("irreversible")).toContain("ConfirmDialog");
    expect(comps("delete")).toContain("ConfirmDialog");
  });
});

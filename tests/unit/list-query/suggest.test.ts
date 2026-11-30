// @vitest-environment node
// Money strings carry the no-break space Intl puts before „€“.
import { describe, expect, it } from "vitest";
import {
  lastWord,
  suggest,
  SUGGEST_MAX_PHONE,
  withoutFragment,
} from "@aurora/svelte/list-query";
import { emptyState } from "@aurora/svelte/query";
import { DE } from "./de-format.js";
import { LEDGER_DEF, UUID_A, UUID_B } from "./defs.js";

const ctx = { scopeYear: 2026 };
const members = {
  mitglied: [
    { value: UUID_A, label: "Anna Müller" },
    { value: UUID_B, label: "Annika Schmid" },
  ],
};

describe("suggest", () => {
  it("offers nothing for plain text: no dropdown noise", () => {
    expect(suggest(LEDGER_DEF, "miete", { format: DE, ctx })).toEqual([]);
  });

  it("turns an amount into a Betrag filter", () => {
    const [s] = suggest(LEDGER_DEF, "12,50", { format: DE, ctx });
    expect(s).toMatchObject({
      kind: "facet",
      facetKey: "betrag",
      label: "Betrag genau 12,50 €",
      value: { kind: "money-range", min: 1250, max: 1250 },
      consumes: "12,50",
    });
  });

  it("turns a range into an open or closed Betrag filter", () => {
    expect(suggest(LEDGER_DEF, ">50", { format: DE, ctx })[0]).toMatchObject({
      label: "Betrag ab 50,00 €",
      value: { kind: "money-range", min: 5000 },
    });
    expect(suggest(LEDGER_DEF, "50-100", { format: DE, ctx })[0]).toMatchObject(
      {
        value: { kind: "money-range", min: 5000, max: 10000 },
      },
    );
  });

  it("puts a typed day into the page's Buchungsjahr, never the clock's", () => {
    const s = suggest(LEDGER_DEF, "31.10.", { format: DE, ctx }).find(
      (x) => x.kind === "facet" && x.facetKey === "datum",
    );
    expect(s).toMatchObject({
      label: "Datum: 31.10.2026",
      value: { kind: "date-range", von: "2026-10-31", bis: "2026-10-31" },
    });
  });

  it("offers an enum option by the start of its label, folded", () => {
    const s = suggest(LEDGER_DEF, "gepru", { format: DE, ctx });
    expect(s.map((x) => x.label)).toContain("Status: Geprüft");
  });

  it("does not offer an option that is already on", () => {
    const state = {
      ...emptyState(),
      filters: { status: { kind: "enum" as const, values: ["offen"] } },
    };
    expect(
      suggest(LEDGER_DEF, "offen", { format: DE, ctx, state }).map(
        (x) => x.label,
      ),
    ).not.toContain("Status: Offen");
  });

  it("adds a picked option to the facet's values (OR within a facet)", () => {
    const state = {
      ...emptyState(),
      filters: { status: { kind: "enum" as const, values: ["offen"] } },
    };
    const s = suggest(LEDGER_DEF, "abgel", { format: DE, ctx, state })[0];
    expect(s).toMatchObject({
      value: { kind: "enum", values: ["offen", "abgelehnt"] },
    });
  });

  it("finds a member by every word typed, folded (mueller finds Müller)", () => {
    const s = suggest(LEDGER_DEF, "anna mueller", {
      format: DE,
      ctx,
      options: members,
    });
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({
      label: "Mitglied: Anna Müller",
      value: { kind: "entity", ids: [UUID_A] },
      consumes: "anna mueller",
    });
  });

  it("carries an entity option's detail, so namesakes are told apart", () => {
    const s = suggest(LEDGER_DEF, "anna", {
      format: DE,
      ctx,
      options: {
        mitglied: [
          {
            value: "m1",
            label: "Anna Mueller",
            detail: "anna@example.net · seit 2019",
          },
          {
            value: "m2",
            label: "Anna Mueller",
            detail: "keine E-Mail · seit 2004",
          },
          { value: "m3", label: "Anna Ohne" },
        ],
      },
    });
    expect(s.map((x) => x.detail)).toEqual([
      "anna@example.net · seit 2019",
      "keine E-Mail · seit 2004",
      undefined,
    ]);
    expect(s[0]!.label).toBe(s[1]!.label);
  });

  it("opens an exact business ID through the page's resolver", () => {
    const s = suggest(LEDGER_DEF, "AUS-14", {
      format: DE,
      ctx,
      resolveId: (t) =>
        t.raw === "AUS-14"
          ? { label: "AUS-2026-014", href: "/app/inbox/x" }
          : null,
    });
    expect(s[0]).toMatchObject({
      kind: "open",
      href: "/app/inbox/x",
      hint: "öffnen",
    });
  });

  it("caps the list (6 desktop, 5 phone)", () => {
    const many = {
      mitglied: Array.from({ length: 20 }, (_, i) => ({
        value: `${String(i).padStart(8, "0")}-0000-4000-8000-000000000000`,
        label: `Anna Beispiel ${i}`,
      })),
    };
    expect(
      suggest(LEDGER_DEF, "anna", { format: DE, ctx, options: many }),
    ).toHaveLength(6);
    expect(
      suggest(LEDGER_DEF, "anna", {
        format: DE,
        ctx,
        options: many,
        max: SUGGEST_MAX_PHONE,
      }),
    ).toHaveLength(5);
  });
});

describe("draft editing", () => {
  it("reads the word under the caret", () => {
    expect(lastWord("miete 12,50")).toBe("12,50");
    expect(lastWord("miete ")).toBe("");
  });

  it("takes the accepted fragment out and tidies the spaces", () => {
    expect(withoutFragment("miete 12,50 juni", "12,50")).toBe("miete juni");
    expect(withoutFragment("12,50", "12,50")).toBe("");
  });
});

describe("suggest in a scope", () => {
  const kategorien = {
    kategorie: [
      { value: "k1", label: "Fahrtkosten Verein" },
      { value: "k2", label: "Fahrtkosten Event" },
    ],
  };

  it("offers nothing from a facet that is dead in the scope", () => {
    expect(
      suggest(LEDGER_DEF, "fahrt", {
        format: DE,
        ctx,
        options: kategorien,
      }).map((s) => s.label),
    ).toEqual([
      "Kategorie: Fahrtkosten Verein",
      "Kategorie: Fahrtkosten Event",
    ]);
    expect(
      suggest(LEDGER_DEF, "fahrt", {
        format: DE,
        ctx,
        options: kategorien,
        exclude: new Set(["kategorie"]),
      }),
    ).toEqual([]);
  });

  it("leaves out an option that holds nothing in the scope", () => {
    const out = suggest(LEDGER_DEF, "fahrt", {
      format: DE,
      ctx,
      options: kategorien,
      scopeCounts: { kategorie: { k1: 0, k2: 3 } },
    });
    expect(out.map((s) => s.label)).toEqual(["Kategorie: Fahrtkosten Event"]);
  });

  it("still offers the amount filter when only an enum is excluded", () => {
    expect(
      suggest(LEDGER_DEF, ">100", {
        format: DE,
        ctx,
        exclude: new Set(["kategorie"]),
      })[0],
    ).toMatchObject({
      facetKey: "betrag",
    });
    expect(
      suggest(LEDGER_DEF, ">100", {
        format: DE,
        ctx,
        exclude: new Set(["betrag"]),
      }),
    ).toEqual([]);
  });
});

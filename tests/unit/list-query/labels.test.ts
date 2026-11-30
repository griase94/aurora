// @vitest-environment node
// Money strings carry the no-break space Intl puts before „€“.
import { describe, expect, it } from "vitest";
import {
  activeFilterItems,
  countNoun,
  facetChipLabel,
  filterButtonLabel,
  filterSummary,
  joinFacts,
  formatDateRange,
  formatMoneyRange,
  hitsLabel,
} from "@aurora/svelte/list-query";
import { emptyState } from "@aurora/svelte/query";
import type { ListQueryState } from "@aurora/svelte/query";
import { LEDGER_DEF, UUID_A } from "./defs.js";
import { DE } from "./de-format.js";

const facet = (key: string) => LEDGER_DEF.facets.find((f) => f.key === key)!;

describe("formatDateRange", () => {
  it.each([
    ["2026-10-31", "2026-10-31", "31.10.2026"],
    ["2026-10-01", "2026-10-31", "Oktober 2026"],
    ["2026-02-01", "2026-02-28", "Februar 2026"],
    ["2026-01-01", "2026-12-31", "2026"],
    ["2026-10-01", "2026-10-15", "01.10.2026 – 15.10.2026"],
    ["2026-01-01", "2026-06-30", "1. Halbjahr 2026"],
    ["2026-07-01", "2026-12-31", "2. Halbjahr 2026"],
    ["2026-04-01", "2026-06-30", "2. Quartal 2026"],
    ["2026-10-01", "2026-12-31", "4. Quartal 2026"],
    ["2026-02-01", "2026-04-30", "01.02.2026 – 30.04.2026"],
    ["2026-10-01", undefined, "ab 01.10.2026"],
    [undefined, "2026-10-31", "bis 31.10.2026"],
  ] as const)("%s..%s -> %s", (von, bis, out) => {
    expect(formatDateRange(von, bis, DE)).toBe(out);
  });

  it("does not call a range a month when it stops short of the last day", () => {
    expect(formatDateRange("2026-02-01", "2026-02-27", DE)).toBe(
      "01.02.2026 – 27.02.2026",
    );
  });
});

describe("formatMoneyRange", () => {
  it("formats integer cents the de-DE way, open on either side", () => {
    expect(formatMoneyRange(1250, 1250, DE)).toBe("12,50 €");
    expect(formatMoneyRange(5000, 10000, DE)).toBe("50,00 € – 100,00 €");
    expect(formatMoneyRange(5000, undefined, DE)).toBe("ab 50,00 €");
    expect(formatMoneyRange(undefined, 123456, DE)).toBe("bis 1.234,56 €");
  });
});

describe("facet words", () => {
  it("joins enum labels and names the facet", () => {
    expect(
      facetChipLabel(
        facet("status"),
        {
          kind: "enum",
          values: ["offen", "geprueft"],
        },
        {},
        DE,
      ),
    ).toBe("Status: Offen, Geprüft");
  });

  it("reads a flag as its label alone", () => {
    expect(
      facetChipLabel(facet("belegFehlt"), { kind: "flag", on: true }, {}, DE),
    ).toBe("Beleg fehlt");
  });

  it("names an entity by the label the page passed, never by its id", () => {
    const words = facetChipLabel(
      facet("mitglied"),
      { kind: "entity", ids: [UUID_A] },
      { mitglied: [{ value: UUID_A, label: "Anna Müller" }] },
      DE,
    );
    expect(words).toBe("Mitglied: Anna Müller");
  });
});

describe("active filters", () => {
  const state: ListQueryState = {
    ...emptyState(),
    q: "miete",
    filters: {
      // Set in the reverse of preset order on purpose.
      belegFehlt: { kind: "flag", on: true },
      status: { kind: "enum", values: ["offen"] },
      betrag: { kind: "money-range", min: 5000 },
    },
  };

  it("lists filters in preset order, so nothing jumps", () => {
    expect(activeFilterItems(LEDGER_DEF, state).map((i) => i.key)).toEqual([
      "status",
      "betrag",
      "belegFehlt",
    ]);
  });

  it("puts the search term first only when asked", () => {
    const items = activeFilterItems(
      LEDGER_DEF,
      state,
      {},
      { includeSearch: true },
      DE,
    );
    expect(items[0]).toMatchObject({ key: "q", value: "„miete“" });
  });

  it("reads as one phone line of values", () => {
    expect(
      filterSummary(LEDGER_DEF, state, {}, DE).replace(/\u00a0/g, " "),
    ).toBe("Offen · ab 50,00 € · Beleg fehlt");
  });

  it("wraps a summary only between facts, never before a dot", () => {
    const joined = joinFacts(["Oktober 2026", "ab 50,00 €", "Beleg fehlt"]);
    // Every break opportunity (an ordinary space) follows a dot.
    expect(joined.split(" ")).toEqual([
      "Oktober\u00a02026\u00a0·",
      "ab\u00a050,00\u00a0€\u00a0·",
      "Beleg\u00a0fehlt",
    ]);
    // A long fact still wraps at its own spaces.
    const long = "Bewirtung, Reisekosten, Veranstaltungen, Bankgebühren";
    expect(joinFacts([long])).toBe(long);
    expect(joinFacts(["", "Offen"])).toBe("Offen");
  });

  it("counts facets, not the search, on the Filter button", () => {
    expect(filterButtonLabel(state, DE)).toBe("Filter (3)");
    expect(filterButtonLabel(emptyState(), DE)).toBe("Filter");
  });
});

describe("counts", () => {
  it("groups the de-DE way and picks the noun by number", () => {
    expect(countNoun(1482, LEDGER_DEF.noun, DE)).toBe("1.482 Buchungen");
    expect(countNoun(1, LEDGER_DEF.noun, DE)).toBe("1 Buchung");
    expect(hitsLabel(0, DE)).toBe("Keine Treffer");
    expect(hitsLabel(37, DE)).toBe("37 Treffer");
  });
});

describe("without a format the helpers speak English", () => {
  it("writes days, months, quarters and open ends in English", () => {
    expect(formatDateRange("2026-10-31", "2026-10-31")).toBe("10/31/2026");
    expect(formatDateRange("2026-10-01", "2026-10-31")).toBe("October 2026");
    expect(formatDateRange("2026-04-01", "2026-06-30")).toBe("Q2 2026");
    expect(formatDateRange("2026-07-01", "2026-12-31")).toBe("H2 2026");
    expect(formatDateRange("2026-10-01", undefined)).toBe("from 10/01/2026");
  });

  it("prints amounts without a currency as plain numbers", () => {
    expect(formatMoneyRange(5000)).toBe("from 50.00");
    expect(formatMoneyRange(undefined, 123456)).toBe("up to 1,234.56");
  });

  it("counts results with English plurals and grouping", () => {
    expect(hitsLabel(0)).toBe("No results");
    expect(hitsLabel(1)).toBe("1 result");
    expect(hitsLabel(1482)).toBe("1,482 results");
    expect(countNoun(1482, { one: "entry", many: "entries" })).toBe(
      "1,482 entries",
    );
  });

  it("quotes the search term the English way", () => {
    const items = activeFilterItems(
      LEDGER_DEF,
      { ...emptyState(), q: "rent" },
      {},
      { includeSearch: true },
    );
    expect(items[0]).toMatchObject({ label: "Search", value: "“rent”" });
  });
});

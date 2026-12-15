/**
 * NoResults: the quiet answer to zero hits, with the way back.
 */
import { render, screen, cleanup } from "@testing-library/svelte";
import { createRawSnippet, flushSync } from "svelte";
import { describe, it, expect, vi, afterEach, beforeAll, afterAll } from "vitest";
import NoResults from "./NoResults.svelte";
import { KIT_MEMBERS_DEF } from "../../../../../../../apps/docs/src/lib/kit/fixtures/list-query/defs.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(cleanup);

const base = {
  def: KIT_MEMBERS_DEF,
  headingLevel: 3 as const,
  onRemove: () => {},
  onReset: () => {},
};

describe("NoResults", () => {
  it("echoes the query in the title", () => {
    render(NoResults, {
      props: { ...base, q: "Anna Mueler", items: [], result: { totalAll: 2000 } },
    });
    expect(screen.getByTestId("list-query-no-results").textContent).toContain("Nichts gefunden für „Anna Mueler“");
  });

  it("offers at most two relax offers with their counts", () => {
    const onRelax = vi.fn();
    render(NoResults, {
      props: {
        ...base,
        q: "",
        items: [
          { key: "role", label: "Mitgliedsart", value: "Fördernd", full: "Mitgliedsart: Fördernd" },
          { key: "status", label: "Status", value: "Ausgetreten", full: "Status: Ausgetreten" },
        ],
        result: {
          totalAll: 2000,
          relax: [
            { facetKey: "role", count: 12 },
            { facetKey: "status", count: 4 },
            { facetKey: "beitrag", count: 1 },
          ],
        },
        onRelax,
      },
    });
    expect(screen.getAllByTestId(/^list-query-relax-/)).toHaveLength(2);
    const relax = screen.getByTestId("list-query-relax-role");
    expect(relax.textContent?.replace(/\s+/g, " ")).toContain("Ohne Mitgliedsart: 12 Treffer");
    relax.click();
    expect(onRelax).toHaveBeenCalledWith("role");
  });

  it("names its reset by what it clears: facets, or a search and facets", () => {
    const facets = [{ key: "role", label: "Mitgliedsart", value: "Fördernd", full: "Mitgliedsart: Fördernd" }];
    const { unmount } = render(NoResults, { props: { ...base, q: "", items: facets, result: { totalAll: 2000 } } });
    expect(screen.getByTestId("list-query-no-results-reset").textContent?.trim()).toBe("Alle Filter zurücksetzen");
    unmount();
    render(NoResults, { props: { ...base, q: "x", items: facets, result: { totalAll: 2000 } } });
    expect(screen.getByTestId("list-query-no-results-reset").textContent?.trim()).toBe("Alles zurücksetzen");
  });

  it("resets everything from its one reset", () => {
    const onReset = vi.fn();
    render(NoResults, {
      props: {
        ...base,
        onReset,
        q: "x",
        items: [{ key: "role", label: "Mitgliedsart", value: "Fördernd", full: "Mitgliedsart: Fördernd" }],
        result: { totalAll: 2000 },
      },
    });
    screen.getByTestId("list-query-no-results-reset").click();
    expect(onReset).toHaveBeenCalledOnce();
  });

  it("says when the words themselves find nothing, and offers „Ohne Suche“ with its count", () => {
    const onRemove = vi.fn();
    render(NoResults, {
      props: {
        ...base,
        onRemove,
        q: "Anna Mueler",
        items: [{ key: "role", label: "Mitgliedsart", value: "Fördernd", full: "Mitgliedsart: Fördernd" }],
        result: { totalAll: 2000, relax: [], search: { alone: 0, without: 312 } },
      },
    });
    const box = screen.getByTestId("list-query-no-results");
    expect(box.textContent).toContain("Die Suche findet auch ohne Filter nichts.");
    const offer = screen.getByTestId("list-query-relax-q");
    expect(offer.textContent?.replace(/\s+/g, " ").trim()).toBe("Ohne Suche: 312 Treffer");
    offer.click();
    expect(onRemove).toHaveBeenCalledWith("q");
  });

  it("with only a year to offer, it says so instead of suggesting a typo", () => {
    render(NoResults, {
      props: {
        ...base,
        q: "Sommerfest",
        items: [{ key: "q", label: "Suche", value: "Sommerfest", full: "Suche: „Sommerfest“" }],
        result: { totalAll: 2000, scopeElsewhere: [{ year: 2025, count: 2 }] },
        yearHref: (y: number) => `?jahr=${y}`,
      },
    });
    const box = screen.getByTestId("list-query-no-results");
    expect(box.textContent).toContain("Dieses Jahr nicht, aber 2025 schon.");
    expect(box.textContent).not.toContain("Schreibweise");
    // Only the search is set: the reset says what it does.
    expect(screen.getByTestId("list-query-no-results-reset").textContent?.trim()).toBe("Suche leeren");
  });

  it("every offer has one height and one weight (secondary); the reset steps back to ghost", () => {
    render(NoResults, {
      props: {
        ...base,
        q: "",
        items: [
          { key: "mitgliedsart", label: "Mitgliedsart", value: "Fördernd", full: "Mitgliedsart: Fördernd" },
          { key: "betrag", label: "Betrag", value: "ab 50,00 €", full: "Betrag: ab 50,00 €" },
        ],
        result: {
          totalAll: 2000,
          relax: [
            { facetKey: "mitgliedsart", count: 12 },
            { facetKey: "betrag", count: 3 },
          ],
        },
        onRelax: () => {},
      },
    });
    const first = screen.getByTestId("list-query-relax-mitgliedsart");
    const second = screen.getByTestId("list-query-relax-betrag");
    const reset = screen.getByTestId("list-query-no-results-reset");
    for (const b of [first, second, reset]) expect(b.getAttribute("data-button-size")).toBe("md");
    expect(first.getAttribute("data-variant")).toBe("secondary");
    // Each offer returns rows: none is quieter than another.
    expect(second.getAttribute("data-variant")).toBe("secondary");
    expect(reset.getAttribute("data-variant")).toBe("ghost");
  });

  it("standalone, a search alone still offers its way out („Suche leeren“)", () => {
    const onReset = vi.fn();
    render(NoResults, {
      props: { ...base, q: "Anna Mueler", items: [], result: { totalAll: 2000 }, onReset },
    });
    const reset = screen.getByTestId("list-query-no-results-reset");
    expect(reset.textContent?.trim()).toBe("Suche leeren");
    reset.click();
    expect(onReset).toHaveBeenCalledOnce();
  });

  it("under a query row it neither echoes the chips nor repeats the reset", () => {
    render(NoResults, {
      props: {
        ...base,
        q: "",
        underQueryRow: true,
        items: [{ key: "role", label: "Mitgliedsart", value: "Fördernd", full: "Mitgliedsart: Fördernd" }],
        result: { totalAll: 2000, relax: [{ facetKey: "role", count: 4 }] },
      },
    });
    expect(screen.queryByTestId("list-query-no-results-reset")).toBeNull();
    expect(screen.queryAllByTestId(/^list-query-no-results-chip/)).toHaveLength(0);
    expect(screen.getByTestId("list-query-relax-role")).toBeTruthy();
  });

  it("never speaks on its own: the ResultLine announces", () => {
    render(NoResults, { props: { ...base, q: "x", items: [], result: { totalAll: 2000 } } });
    const el = screen.getByTestId("list-query-no-results");
    expect(el.getAttribute("aria-live")).toBeNull();
    expect(el.getAttribute("role")).toBeNull();
  });

  it("hands an empty collection to the page's empty state", () => {
    const empty = createRawSnippet(() => ({ render: () => `<p data-testid="page-empty">Noch keine Mitglieder.</p>` }));
    render(NoResults, { props: { ...base, q: "", items: [], result: { totalAll: 0 }, empty } });
    expect(screen.getByTestId("page-empty")).toBeTruthy();
    expect(screen.queryByTestId("list-query-no-results")).toBeNull();
  });
});

describe("NoResults — the heading level is the caller's choice", () => {
  afterEach(() => vi.restoreAllMocks());

  it("renders the level it is given, without a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(NoResults, { props: { ...base, headingLevel: 2, q: "", items: [], result: { totalAll: 2000 } } });
    flushSync();
    expect(screen.getByRole("heading", { level: 2 })).toBeTruthy();
    expect(warn).not.toHaveBeenCalled();
  });

  it("left out, it still renders an h3 and warns in development (until 0.22)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { headingLevel: _omit, ...rest } = base;
    // @ts-expect-error: headingLevel is required; the fallback is what this test pins.
    render(NoResults, { props: { ...rest, q: "", items: [], result: { totalAll: 2000 } } });
    flushSync();
    expect(screen.getByRole("heading", { level: 3 })).toBeTruthy();
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0]?.[0])).toContain("NoResults");
  });
});

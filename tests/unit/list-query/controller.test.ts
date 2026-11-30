// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createListQuery,
  type ListQueryNavigate,
} from "@aurora/svelte/list-query";
import type { ListQueryResult } from "@aurora/svelte/query";
import { LEDGER_DEF as DEF } from "./defs.js";

const result = (totalAll = 500): ListQueryResult<{ id: string }> => ({
  rows: [],
  total: totalAll,
  totalAll,
  page: 1,
  hasMore: false,
});

function setup(search = "year=2026") {
  const calls: { url: string; replace: boolean; reason: string }[] = [];
  const navigate: ListQueryNavigate = (url, o) => {
    calls.push({ url, ...o });
  };
  const url = new URL(`https://app.test/app/ausgaben?${search}`);
  const q = createListQuery(DEF, url, result(), { navigate });
  /** What the router would do: land the last navigation. */
  const land = (i = calls.length - 1) =>
    q.update(new URL(`https://app.test${calls[i]!.url}`), result());
  return { q, calls, land };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("createListQuery", () => {
  it("keeps the draft at once and writes the URL after the debounce, replacing", () => {
    const { q, calls } = setup();
    q.setDraft("an");
    q.setDraft("anna");
    expect(q.get().draft).toBe("anna");
    expect(q.get().live.q).toBe("anna");
    expect(q.get().state.q).toBe("");
    expect(q.get().pending).toBe(true);
    vi.advanceTimersByTime(199);
    expect(calls).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(calls).toEqual([
      {
        url: "/app/ausgaben?year=2026&q=anna",
        replace: true,
        reason: "search",
      },
    ]);
  });

  it("commits a facet with one pushing navigation that carries the pending search", () => {
    const { q, calls } = setup();
    q.setDraft("porto");
    q.toggleEnum("status", "offen");
    expect(calls).toEqual([
      {
        url: "/app/ausgaben?year=2026&q=porto&status=offen",
        replace: false,
        reason: "commit",
      },
    ]);
    vi.advanceTimersByTime(1000);
    expect(calls).toHaveLength(1);
  });

  it("does not clobber the draft when its own earlier write lands", () => {
    const { q, calls, land } = setup();
    q.setDraft("ann");
    vi.advanceTimersByTime(200);
    q.setDraft("anna m");
    land(0);
    expect(q.get().state.q).toBe("ann");
    expect(q.get().draft).toBe("anna m");
    vi.advanceTimersByTime(200);
    expect(calls.at(-1)!.url).toBe("/app/ausgaben?year=2026&q=anna+m");
  });

  it("re-syncs the draft when the URL changes for another reason (Back, a link)", () => {
    const { q } = setup();
    q.setDraft("anna");
    vi.advanceTimersByTime(200);
    q.update(
      new URL("https://app.test/app/ausgaben?year=2026&q=berta"),
      result(),
    );
    expect(q.get().draft).toBe("berta");
    expect(q.get().pending).toBe(false);
  });

  it("starts every commit at page 1 and appends the next page with more()", () => {
    const { q, calls, land } = setup("page=3");
    expect(q.get().state.page).toBe(3);
    q.more();
    expect(calls.at(-1)).toMatchObject({
      url: "/app/ausgaben?page=3-4",
      replace: true,
      reason: "more",
    });
    land();
    q.toggleEnum("status", "offen");
    expect(calls.at(-1)!.url).toBe("/app/ausgaben?status=offen");
  });

  it("toggles enum values, single-select facets replace", () => {
    const { q, calls, land } = setup("");
    q.toggleEnum("status", "offen");
    land();
    q.toggleEnum("status", "geprueft");
    land();
    expect(q.get().state.filters["status"]).toEqual({
      kind: "enum",
      values: ["offen", "geprueft"],
    });
    q.toggleEnum("art", "ausgabe");
    land();
    q.toggleEnum("art", "einnahme");
    land();
    expect(q.get().state.filters["art"]).toEqual({
      kind: "enum",
      values: ["einnahme"],
    });
    // A burst of toggles before any navigation lands still accumulates.
    q.toggleEnum("status", "offen");
    expect(calls.at(-1)!.url).toBe(
      "/app/ausgaben?status=geprueft&art=einnahme",
    );
    q.toggleEnum("status", "abgelehnt");
    expect(calls.at(-1)!.url).toBe(
      "/app/ausgaben?status=geprueft,abgelehnt&art=einnahme",
    );
  });

  it("resets search, facets and view in one push, keeping foreign params", () => {
    const { q, calls } = setup("year=2026&ansicht=zu-pruefen&q=x");
    expect(q.get().state.view).toBe("zu-pruefen");
    q.reset();
    expect(calls.at(-1)).toMatchObject({
      url: "/app/ausgaben?year=2026",
      replace: false,
    });
    expect(q.get().draft).toBe("");
  });

  it("applies a view, and shows geändert once it is edited", () => {
    const { q, land } = setup("");
    q.setView("zu-pruefen");
    land();
    expect(q.get().viewDirty).toBe(false);
    q.setFilter("belegFehlt", { kind: "flag", on: true });
    land();
    expect(q.get().state.view).toBe("zu-pruefen");
    expect(q.get().viewDirty).toBe(true);
  });

  it("removes a facet the active view set, and the removal survives the URL", () => {
    const { q, calls, land } = setup("ansicht=zu-pruefen");
    expect(q.get().state.filters.status).toBeDefined();
    q.setFilter("status", null);
    expect(calls.at(-1)!.url).toBe("/app/ausgaben?ansicht=zu-pruefen&status=");
    land();
    expect(q.get().state.view).toBe("zu-pruefen");
    expect(q.get().state.filters.status).toBeUndefined();
    expect(q.get().viewDirty).toBe(true);
  });

  it("clears a sort the active view set", () => {
    const { q, calls, land } = setup("");
    q.setView("ohne-beleg");
    land();
    expect(q.get().state.sort).toBe("betrag");
    q.setSort(null);
    land();
    expect(calls.at(-1)!.url).toBe(
      "/app/ausgaben?ansicht=ohne-beleg&belegFehlt=true&sort=&dir=",
    );
    expect(q.get().state.sort).toBeUndefined();
    expect(q.get().viewDirty).toBe(true);
  });

  it("navigates nowhere for a commit that changes nothing", () => {
    const { q, calls, land } = setup("betragMin=500");
    q.setFilter("status", null);
    q.setFilter("betrag", { kind: "money-range", min: 500 });
    q.reset();
    land();
    q.reset();
    q.setView(null);
    q.setPage(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe("/app/ausgaben");
    expect(q.get().pending).toBe(false);
  });

  it("resolves a custom view id once the views are known", () => {
    const { q } = setup("ansicht=meine");
    expect(q.get().state.view).toBeUndefined();
    q.setCustomViews([{ id: "meine", params: "status=offen" }]);
    expect(q.get().state.view).toBe("meine");
    expect(q.get().state.filters.status).toEqual({
      kind: "enum",
      values: ["offen"],
    });
  });

  it("sets and clears the sort, with the declared default direction", () => {
    const { q, calls, land } = setup("");
    q.setSort("datum");
    expect(calls.at(-1)!.url).toBe("/app/ausgaben?sort=datum&dir=desc");
    land();
    q.setSort(null);
    expect(calls.at(-1)!.url).toBe("/app/ausgaben");
  });

  it("derives the tier from totalAll and notifies subscribers", () => {
    const { q } = setup();
    const seen: string[] = [];
    const stop = q.subscribe((s) => seen.push(s.draft));
    q.setDraft("x");
    stop();
    q.setDraft("xy");
    expect(seen).toEqual(["", "x"]);
    expect(q.get().tier).toBe("full");
    q.update(new URL("https://app.test/app/ausgaben"), result(12));
    expect(q.get().tier).toBe("full");
  });

  it("saved views lift a small list to full, as declared views do", () => {
    const def = { ...DEF, views: undefined };
    const q = createListQuery(
      def,
      new URL("https://app.test/app/ausgaben"),
      result(12),
      { navigate: () => {} },
    );
    expect(q.get().tier).toBe("search");
    q.setCustomViews([{ id: "meine", params: "q=x" }]);
    expect(q.get().tier).toBe("full");
  });

  it("a quiet list opened filtered shows its search tier, and keeps it after a reset", () => {
    const quiet = createListQuery(
      DEF,
      new URL("https://app.test/app/ausgaben"),
      result(7),
      { navigate: () => {} },
    );
    expect(quiet.get().tier).toBe("quiet");
    const q = createListQuery(
      DEF,
      new URL("https://app.test/app/ausgaben?q=porto"),
      result(7),
      { navigate: () => {} },
    );
    expect(q.get().tier).toBe("search");
    q.reset();
    q.update(new URL("https://app.test/app/ausgaben"), result(7));
    expect(q.get().state.q).toBe("");
    expect(q.get().tier).toBe("search");
  });

  it("builds links that keep params the list does not own", () => {
    const { q } = setup("year=2026&view=matrix");
    expect(q.hrefFor({ q: "x", filters: {}, page: 1 })).toBe(
      "/app/ausgaben?year=2026&view=matrix&q=x",
    );
  });

  it("flushes the search at once on Enter", () => {
    const { q, calls } = setup("");
    q.setDraft("porto");
    q.flushSearch();
    expect(calls).toEqual([
      { url: "/app/ausgaben?q=porto", replace: true, reason: "search" },
    ]);
  });
});

describe("setFilters from the phone's sheet", () => {
  const BETRAG = { kind: "money-range", min: 1000, max: 5000 } as const;

  it("can replace the current entry (the sheet's own) and says it navigated", () => {
    const { q, calls } = setup();
    expect(q.setFilters({ betrag: BETRAG }, { replace: true })).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.replace).toBe(true);
    expect(calls[0]!.reason).toBe("commit");
  });

  it("pushes by default, and an unchanged batch navigates nowhere", () => {
    const { q, calls, land } = setup();
    expect(q.setFilters({ betrag: BETRAG })).toBe(true);
    expect(calls[0]!.replace).toBe(false);
    land();
    expect(q.setFilters({ betrag: BETRAG })).toBe(false);
    expect(calls).toHaveLength(1);
  });
});

/**
 * The client list's own short-cuts: an echo of its own
 * write computes nothing again, another address recomputes, and the quick
 * row's scope counts are recorded for quick-only states and dropped with
 * new data.
 */
describe("createListQuery with compute (client list)", () => {
  type Row = { id: string };
  const counted = (
    n: number,
    facetCounts?: ListQueryResult<Row>["facetCounts"],
  ): ListQueryResult<Row> => ({
    ...result(n),
    total: n,
    ...(facetCounts && { facetCounts }),
  });

  function client(search = "year=2026") {
    const calls: { url: string }[] = [];
    const compute = vi.fn(
      (live: { q: string; filters: Record<string, unknown> }) =>
        counted(live.q ? 3 : 500, { kategorie: { a: live.q ? 0 : 4 } }),
    );
    const q = createListQuery<Row>(
      DEF,
      new URL(`https://app.test/app/x?${search}`),
      counted(500),
      {
        navigate: (url) => {
          calls.push({ url });
        },
        compute: compute as never,
      },
    );
    const at = (u: string) => new URL(`https://app.test${u}`);
    return { q, calls, compute, at };
  }

  it("computes a commit once: its own echo with sameData asks nothing again", () => {
    const { q, calls, compute, at } = client();
    q.toggleEnum("status", "offen");
    const before = compute.mock.calls.length;
    const seen = vi.fn();
    const off = q.subscribe(seen);
    seen.mockClear();
    q.update(at(calls.at(-1)!.url), counted(500), { sameData: true });
    expect(compute.mock.calls.length).toBe(before);
    expect(seen).not.toHaveBeenCalled();
    off();
  });

  it("recomputes and emits for another address with the same data (Back)", () => {
    const { q, compute, at } = client("year=2026&status=offen");
    const before = compute.mock.calls.length;
    const seen = vi.fn();
    const off = q.subscribe(seen);
    seen.mockClear();
    q.update(at("/app/x?year=2026&status=geprueft"), counted(500), {
      sameData: true,
    });
    expect(compute.mock.calls.length).toBeGreaterThan(before);
    expect(seen).toHaveBeenCalled();
    expect(q.get().state.filters["status"]).toEqual({
      kind: "enum",
      values: ["geprueft"],
    });
    off();
  });

  it("records scope counts for quick-only states, never for a typed one", () => {
    const { q } = client();
    expect(q.get().scopeCounts).toEqual({ kategorie: { a: 4 } });
    q.setDraft("anna");
    vi.advanceTimersByTime(1); // the draft's frame
    // The live answer counts 0 for the typed state; the scope keeps its own.
    expect(q.get().result.facetCounts).toEqual({ kategorie: { a: 0 } });
    expect(q.get().scopeCounts).toEqual({ kategorie: { a: 4 } });
  });

  it("forgets what its scopes counted when new data arrives", () => {
    const { q, compute, at } = client();
    expect(q.get().scopeCounts).toEqual({ kategorie: { a: 4 } });
    compute.mockImplementation(() => counted(500, { kategorie: { a: 9 } }));
    q.update(at("/app/x?year=2026"), counted(501));
    expect(q.get().scopeCounts).toEqual({ kategorie: { a: 9 } });
  });
});

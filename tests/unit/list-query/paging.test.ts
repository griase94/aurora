// @vitest-environment node
/**
 * list-continuation A „Seiten“ with a page-size setter and „Mehr anzeigen“: the URL
 * grammar (`pro=`, `page=4-6`), the window a state shows, and what the
 * controller does with them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  isViewDirty,
  ownedParams,
  parse,
  sameQuery,
  serialize,
  withState,
  PAGE_SIZES_DEFAULT,
  WINDOW_MAX_ROWS,
  defaultPageSize,
  pageCount,
  pageSizeOf,
  pageSizesOf,
  windowOf,
  buildIndex,
  runClientQuery,
} from "@aurora/svelte/query";
import {
  createListQuery,
  type ListQueryNavigate,
} from "@aurora/svelte/list-query";
import type {
  FacetValue,
  ListQueryDef,
  ListQueryResult,
  ListQueryState,
} from "@aurora/svelte/query";
import { LEDGER_DEF as DEF } from "./defs.js";

describe("paging: sizes", () => {
  it("offers 25 · 50 · 100 by default, the def's default always among them", () => {
    expect(PAGE_SIZES_DEFAULT).toEqual([25, 50, 100]);
    expect(pageSizesOf(DEF)).toEqual([25, 50, 100]);
    expect(pageSizesOf({ pageSize: 30 })).toEqual([25, 30, 50, 100]);
    expect(pageSizesOf({ pageSize: 20, pageSizes: [10, 20, 40] })).toEqual([
      10, 20, 40,
    ]);
    expect(pageSizesOf({ pageSize: 20, pageSizes: [40, 10] })).toEqual([
      10, 20, 40,
    ]);
    expect(defaultPageSize({})).toBe(50);
  });

  it("reads the state's size only when the def offers it", () => {
    expect(pageSizeOf(DEF, { size: 25 })).toBe(25);
    expect(pageSizeOf(DEF, { size: 33 })).toBe(50);
    expect(pageSizeOf(DEF, {})).toBe(50);
  });

  it("counts at least one page", () => {
    expect(pageCount(0, 50)).toBe(1);
    expect(pageCount(50, 50)).toBe(1);
    expect(pageCount(51, 50)).toBe(2);
  });
});

describe("paging: the window a state shows", () => {
  it("A shows one page", () => {
    expect(windowOf(DEF, { page: 3 }, "A")).toEqual({
      start: 100,
      end: 150,
      page: 3,
      from: 3,
      size: 50,
    });
  });

  it("A with an appended run shows every page of it", () => {
    expect(windowOf(DEF, { page: 5, from: 3, size: 25 }, "A")).toEqual({
      start: 50,
      end: 125,
      page: 5,
      from: 3,
      size: 25,
    });
  });

  it("B and C show the whole depth", () => {
    expect(windowOf(DEF, { page: 3, from: 2 }, "B")).toEqual({
      start: 0,
      end: 150,
      page: 3,
      from: 1,
      size: 50,
    });
    expect(windowOf(DEF, { page: 2, size: 100 }, "C")).toMatchObject({
      start: 0,
      end: 200,
    });
  });

  it("clamps a page past the end to the last page once the total is known", () => {
    expect(windowOf(DEF, { page: 9999 }, "A", 120)).toMatchObject({
      page: 3,
      from: 3,
      start: 100,
      end: 150,
    });
    expect(windowOf(DEF, { page: 7, from: 5 }, "A", 120)).toMatchObject({
      page: 3,
      from: 3,
    });
    expect(windowOf(DEF, { page: 4 }, "A", 0)).toMatchObject({
      page: 1,
      start: 0,
    });
  });

  it(`never holds more than ${WINDOW_MAX_ROWS} rows in one view`, () => {
    const w = windowOf(DEF, { page: 40, from: 1, size: 25 }, "A");
    expect(w.end - w.start).toBe(WINDOW_MAX_ROWS);
    expect(w.from).toBe(21);
  });
});

describe("codec: pro= and page=from-to", () => {
  it("writes the page size only when it is not the default", () => {
    expect(
      serialize(DEF, { q: "", filters: {}, page: 1, size: 25 }).toString(),
    ).toBe("pro=25");
    expect(
      serialize(DEF, { q: "", filters: {}, page: 1, size: 50 }).toString(),
    ).toBe("");
    expect(parse(DEF, "pro=50").size).toBeUndefined();
    expect(parse(DEF, "pro=100").size).toBe(100);
  });

  it("drops a size the def does not offer, never guesses", () => {
    for (const bad of [
      "pro=33",
      "pro=0",
      "pro=-25",
      "pro=25x",
      "pro=",
      "pro=100000",
    ]) {
      expect(parse(DEF, bad).size, bad).toBeUndefined();
    }
  });

  it("writes an appended run as page=from-to and reads it back", () => {
    const s: ListQueryState = { q: "", filters: {}, page: 6, from: 4 };
    expect(serialize(DEF, s).toString()).toBe("page=4-6");
    expect(parse(DEF, "page=4-6")).toEqual(s);
  });

  it("reads a run that is no run as its last page", () => {
    expect(parse(DEF, "page=6-6")).toEqual({ q: "", filters: {}, page: 6 });
    expect(parse(DEF, "page=7-3")).toEqual({ q: "", filters: {}, page: 3 });
    expect(parse(DEF, "page=1-1")).toEqual({ q: "", filters: {}, page: 1 });
    expect(parse(DEF, "page=x-3")).toEqual({ q: "", filters: {}, page: 1 });
    expect(parse(DEF, "page=0-2")).toEqual({
      q: "",
      filters: {},
      page: 2,
      from: 1,
    });
  });

  it("caps a run at the rows one view may hold", () => {
    expect(parse(DEF, "page=1-40&pro=25")).toMatchObject({
      page: 40,
      from: 21,
      size: 25,
    });
    expect(parse(DEF, "page=1-40")).toMatchObject({ page: 40, from: 31 });
  });

  it("owns pro, so a list never eats another list's param and drops a stale one", () => {
    expect(ownedParams(DEF).has("pro")).toBe(true);
    expect(
      withState(
        DEF,
        { q: "", filters: {}, page: 2, size: 25 },
        "year=2026&pro=100",
      ),
    ).toBe("?year=2026&page=2&pro=25");
  });

  it("a size or a page never makes a view „geändert“ and never changes the question", () => {
    const view = parse(DEF, "ansicht=zu-pruefen&pro=100&page=2-3");
    expect(isViewDirty(DEF, view)).toBe(false);
    expect(sameQuery(DEF, view, parse(DEF, "ansicht=zu-pruefen"))).toBe(true);
    expect(serialize(DEF, view).toString()).toBe(
      "ansicht=zu-pruefen&status=offen&page=2-3&pro=100",
    );
  });

  describe("round-trip for every param combination", () => {
    const qs = ["", "anna 12,50"];
    const filters: Record<string, FacetValue>[] = [
      {},
      { status: { kind: "enum", values: ["offen", "geprueft"] } },
      {
        betrag: { kind: "money-range", min: 1250 },
        datum: { kind: "date-range", von: "2026-01-01", bis: "2026-03-31" },
        belegFehlt: { kind: "flag", on: true },
      },
    ];
    const views = [undefined, "zu-pruefen", "ohne-beleg"];
    const sorts: Pick<ListQueryState, "sort" | "dir">[] = [
      {},
      { sort: "betrag", dir: "desc" },
      { sort: "datum", dir: "asc" },
    ];
    const pages: Pick<ListQueryState, "page" | "from">[] = [
      { page: 1 },
      { page: 3 },
      { page: 6, from: 4 },
    ];
    const sizes = [undefined, 25, 100];
    const cases: ListQueryState[] = [];
    for (const q of qs)
      for (const f of filters)
        for (const view of views)
          for (const sort of sorts)
            for (const pg of pages)
              for (const size of sizes) {
                // A view's own question: the state as the view would read it,
                // then this combination's edits on top.
                const s: ListQueryState = {
                  q,
                  filters: { ...f },
                  ...sort,
                  ...pg,
                };
                if (view) s.view = view;
                if (size !== undefined) s.size = size;
                cases.push(s);
              }

    it(`covers ${qs.length * filters.length * views.length * sorts.length * pages.length * sizes.length} states`, () => {
      expect(cases.length).toBe(486);
    });

    it.each(
      cases.map((s) => [serialize(DEF, s).toString() || "(empty)", s] as const),
    )("%s", (_url, s) => {
      const back = parse(DEF, serialize(DEF, s));
      expect(back).toEqual(s);
      // Equal states give equal URLs.
      expect(serialize(DEF, back).toString()).toBe(
        serialize(DEF, s).toString(),
      );
    });
  });
});

describe("the client matcher answers the window", () => {
  const rows = Array.from({ length: 120 }, (_, i) => ({
    id: `r${i}`,
    bezeichnung: `Zeile ${i}`,
  }));
  const def: ListQueryDef = {
    ...DEF,
    key: "paging",
    mode: "client",
    facets: [],
    views: [],
    sort: [],
  };
  const index = buildIndex(def, rows);
  const at = (search: string, continuation: "A" | "B" = "A") =>
    runClientQuery(index, parse(def, search), { continuation });

  it("A: page 2 holds rows 51 to 100, and says where it starts", () => {
    const r = at("page=2");
    expect(r.rows.map((x) => x.id)).toEqual(
      rows.slice(50, 100).map((x) => x.id),
    );
    expect(r).toMatchObject({ page: 2, offset: 50, hasMore: true, total: 120 });
    expect(r.from).toBeUndefined();
  });

  it("A: a run of pages holds every page of it", () => {
    const r = at("page=2-3&pro=25");
    expect(r.rows.map((x) => x.id)).toEqual(
      rows.slice(25, 75).map((x) => x.id),
    );
    expect(r).toMatchObject({ page: 3, from: 2, offset: 25, hasMore: true });
  });

  it("A: the last page holds the rest and has no more", () => {
    const r = at("page=3");
    expect(r.rows).toHaveLength(20);
    expect(r.hasMore).toBe(false);
  });

  it("A: a page past the end answers the last page", () => {
    const r = at("page=9");
    expect(r.page).toBe(3);
    expect(r.rows).toHaveLength(20);
  });

  it("B keeps the depth", () => {
    const r = at("page=2", "B");
    expect(r.rows).toHaveLength(100);
    expect(r).toMatchObject({ page: 2, offset: 0, hasMore: true });
  });
});

describe("the controller pages", () => {
  const result = (total = 500, page = 1): ListQueryResult<{ id: string }> => ({
    rows: [],
    total,
    totalAll: total,
    page,
    hasMore: false,
  });

  function setup(
    search = "year=2026",
    options: { listKey?: string; continuation?: "A" | "B" } = {},
  ) {
    const calls: { url: string; replace: boolean; reason: string }[] = [];
    const navigate: ListQueryNavigate = (url, o) => {
      calls.push({ url, ...o });
    };
    const url = new URL(`https://app.test/app/ausgaben?${search}`);
    const q = createListQuery(DEF, url, result(), {
      navigate,
      continuation: options.continuation ?? "A",
      ...(options.listKey && { listKey: options.listKey }),
    });
    const land = (r = result()) =>
      q.update(new URL(`https://app.test${calls.at(-1)!.url}`), r);
    return { q, calls, land };
  }

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("a size change goes back to page 1, keeps the filters, the sort and the search, as one Back step", () => {
    const { q, calls } = setup(
      "year=2026&q=anna&status=offen&sort=betrag&dir=desc&page=4-5",
    );
    q.setPageSize(25);
    expect(calls).toEqual([
      {
        url: "/app/ausgaben?year=2026&q=anna&status=offen&sort=betrag&dir=desc&pro=25",
        replace: false,
        reason: "commit",
      },
    ]);
    expect(q.get().state).toMatchObject({
      page: 1,
      size: 25,
      q: "anna",
      sort: "betrag",
    });
    expect(q.get().state.from).toBeUndefined();
  });

  it("a size change to the default drops pro=, and the same size navigates nowhere", () => {
    const { q, calls } = setup("pro=25");
    q.setPageSize(25);
    expect(calls).toHaveLength(0);
    q.setPageSize(50);
    expect(calls.at(-1)!.url).toBe("/app/ausgaben");
  });

  it("ignores a size the list does not offer", () => {
    const { q, calls } = setup();
    q.setPageSize(33);
    expect(calls).toHaveLength(0);
  });

  it("a filter, a sort, a view and the reset keep the size", () => {
    const { q, calls, land } = setup("pro=100&page=3");
    q.toggleEnum("status", "offen");
    expect(calls.at(-1)!.url).toBe("/app/ausgaben?status=offen&pro=100");
    land();
    q.setSort("betrag");
    expect(calls.at(-1)!.url).toContain("pro=100");
    land();
    q.setView("zu-pruefen");
    expect(calls.at(-1)!.url).toBe(
      "/app/ausgaben?ansicht=zu-pruefen&status=offen&pro=100",
    );
    land();
    q.reset();
    // The view brought no sort, so the reset keeps none.
    expect(calls.at(-1)!.url).toBe("/app/ausgaben?pro=100");
  });

  it("a search goes back to page 1 and keeps the size", () => {
    const { q, calls } = setup("pro=25&page=3-4");
    q.setDraft("porto");
    vi.advanceTimersByTime(200);
    expect(calls.at(-1)!.url).toBe("/app/ausgaben?q=porto&pro=25");
  });

  it("A: „Mehr anzeigen“ appends the next page and the URL names the run", () => {
    const { q, calls, land } = setup("page=4");
    q.more();
    expect(calls.at(-1)).toEqual({
      url: "/app/ausgaben?page=4-5",
      replace: true,
      reason: "more",
    });
    land(result(500, 5));
    q.more();
    expect(calls.at(-1)!.url).toBe("/app/ausgaben?page=4-6");
  });

  it("A: a page link after a run shows that page alone", () => {
    const { q, calls } = setup("page=4-6");
    q.setPage(7);
    expect(calls.at(-1)).toEqual({
      url: "/app/ausgaben?page=7",
      replace: false,
      reason: "more",
    });
  });

  it("B: „Weitere“ deepens without a run", () => {
    const { q, calls } = setup("page=2", { continuation: "B" });
    q.more();
    expect(calls.at(-1)!.url).toBe("/app/ausgaben?page=3");
  });

  it("an answer that clamped the page writes the page it shows, over the same entry", () => {
    const { q, calls } = setup("page=9");
    q.update(new URL("https://app.test/app/ausgaben?page=9"), result(120, 3));
    expect(calls.at(-1)).toEqual({
      url: "/app/ausgaben?page=3",
      replace: true,
      reason: "more",
    });
  });

  it("an answer on its own page writes nothing", () => {
    const { q, calls } = setup("page=2");
    q.update(new URL("https://app.test/app/ausgaben?page=2"), result(120, 2));
    expect(calls).toHaveLength(0);
  });

  describe("remembers the size per list", () => {
    function stubStorage() {
      const store = new Map<string, string>();
      vi.stubGlobal("localStorage", {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
      });
      return store;
    }

    it("a pick is stored under the list's key", () => {
      const store = stubStorage();
      const { q } = setup("", { listKey: "ausgaben" });
      q.setPageSize(100);
      expect(store.get("aurora.listQuery.pageSize.ausgaben")).toBe("100");
      q.setPageSize(50);
      expect(store.has("aurora.listQuery.pageSize.ausgaben")).toBe(false);
    });

    it("restore applies the stored size over the same history entry when the URL names none", () => {
      const store = stubStorage();
      store.set("aurora.listQuery.pageSize.ausgaben", "25");
      const { q, calls } = setup("status=offen", { listKey: "ausgaben" });
      q.restorePageSize();
      expect(calls).toEqual([
        {
          url: "/app/ausgaben?status=offen&pro=25",
          replace: true,
          reason: "commit",
        },
      ]);
    });

    it("a URL with its own size wins over the stored one, and a stale stored size is ignored", () => {
      const store = stubStorage();
      store.set("aurora.listQuery.pageSize.ausgaben", "25");
      const a = setup("pro=100", { listKey: "ausgaben" });
      a.q.restorePageSize();
      expect(a.calls).toHaveLength(0);
      store.set("aurora.listQuery.pageSize.ausgaben", "33");
      const b = setup("", { listKey: "ausgaben" });
      b.q.restorePageSize();
      expect(b.calls).toHaveLength(0);
    });

    it("without a key, or without storage, nothing is stored and nothing breaks", () => {
      vi.stubGlobal("localStorage", {
        getItem: () => {
          throw new Error("denied");
        },
        setItem: () => {
          throw new Error("denied");
        },
        removeItem: () => {
          throw new Error("denied");
        },
      });
      const { q, calls } = setup("", { listKey: "ausgaben" });
      q.restorePageSize();
      expect(calls).toHaveLength(0);
      q.setPageSize(25);
      expect(calls.at(-1)!.url).toBe("/app/ausgaben?pro=25");
    });
  });
});

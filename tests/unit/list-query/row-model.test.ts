// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  acceptSuggestion,
  deadFacets,
  fitCount,
  fitTriggers,
  fitRow,
  rowFacets,
  presetFor,
  resolveDatePresets,
  createLocalViewStore,
  viewIdFor,
  createListQuery,
  suggest,
} from "@aurora/svelte/list-query";
import { emptyState } from "@aurora/svelte/query";
import type { ListQueryResult } from "@aurora/svelte/query";
import { DE } from "./de-format.js";
import { LEDGER_DEF } from "./defs.js";

const keys = (fs: { key: string }[]) => fs.map((f) => f.key);

describe("rowFacets", () => {
  it("B: quick facets apart, primaries inline, the rest in + Filter", () => {
    const r = rowFacets(LEDGER_DEF, emptyState(), "B");
    expect(keys(r.quick)).toEqual(["status"]);
    expect(keys(r.inline)).toEqual(["kategorie", "datum"]);
    expect(keys(r.menu)).toEqual(["art", "mitglied", "betrag", "belegFehlt"]);
  });

  it("B: an active non-primary joins the row after the primaries, in preset order", () => {
    const state = {
      ...emptyState(),
      filters: {
        belegFehlt: { kind: "flag" as const, on: true as const },
        mitglied: { kind: "entity" as const, ids: ["x"] },
      },
    };
    expect(keys(rowFacets(LEDGER_DEF, state, "B").inline)).toEqual([
      "kategorie",
      "datum",
      "mitglied",
      "belegFehlt",
    ]);
  });

  it.each(["A", "C"] as const)(
    "%s: no inline triggers, every facet behind one button",
    (a) => {
      const r = rowFacets(LEDGER_DEF, emptyState(), a);
      expect(r.inline).toEqual([]);
      expect(r.menu).toHaveLength(LEDGER_DEF.facets.length - 1);
    },
  );
});

describe("fitCount", () => {
  it("fits whole triggers with their gaps and folds the rest", () => {
    expect(fitCount([100, 100, 100], 300, 4)).toBe(2);
    expect(fitCount([100, 100, 100], 308, 4)).toBe(3);
    expect(fitCount([100], 50, 4)).toBe(0);
    expect(fitCount([], 50, 4)).toBe(0);
  });
});

describe("fitTriggers", () => {
  it("folds inactive triggers first and keeps the preset order", () => {
    // Mitglied, Eingereicht, Betrag inactive; Kategorie active at the end.
    expect(
      fitTriggers([100, 100, 100, 160], [false, false, false, true], 370, 4),
    ).toEqual([true, true, false, true]);
    expect(
      fitTriggers([100, 100, 100, 160], [false, false, false, true], 170, 4),
    ).toEqual([false, false, false, true]);
  });

  it("folds actives from the end only once no inactive one is left", () => {
    expect(fitTriggers([100, 100, 100], [true, false, true], 100, 4)).toEqual([
      true,
      false,
      false,
    ]);
    expect(fitTriggers([100, 100], [true, true], 50, 4)).toEqual([
      false,
      false,
    ]);
  });

  it("an active trigger is never folded while an inactive one stays", () => {
    const widths = [90, 120, 80, 140, 110];
    const active = [false, true, false, false, true];
    for (let available = 0; available <= 600; available += 7) {
      const shown = fitTriggers(widths, active, available, 4);
      const activeFolded = active.some((a, i) => a && !shown[i]);
      const inactiveShown = active.some((a, i) => !a && shown[i]);
      expect(activeFolded && inactiveShown).toBe(false);
    }
  });
});

describe("fitRow (the field lends its growth before any trigger folds)", () => {
  // At 1024: field 400 (basis 288), Mitglied 100 inactive,
  // Betrag 166 and Kategorie 180 active, the menu 107 already taken out of
  // a 430px trigger area: 430 - 107 - 4 = 319 left for triggers.
  const widths = [100, 166, 180];
  const active = [false, true, true];

  it("borrows just enough from the field for what stands", () => {
    const { shown, take } = fitRow(widths, active, 319, 4, 400 - 288);
    // All three need 454; 319 + 112 = 431 holds the two actives (350).
    expect(shown).toEqual([false, true, true]);
    expect(take).toBe(166 + 4 + 180 - 319);
  });

  it("borrows nothing when everything already fits", () => {
    expect(fitRow(widths, active, 460, 4, 112)).toEqual({
      shown: [true, true, true],
      take: 0,
    });
  });

  it("never lends more than the field's growth, then folds from the end", () => {
    const { shown, take } = fitRow(widths, active, 200, 4, 112);
    expect(shown).toEqual([false, true, false]);
    // Only Betrag stands (166): the field keeps the rest of its growth.
    expect(take).toBe(0);
  });

  it("lends to inactive triggers too: the preset's four stand while the field can shrink", () => {
    // Finish review at 1440: Mitglied 92, Eingereicht 112 inactive;
    // Betrag 165, Kategorie 180 active. 496px of room, 561 needed.
    const w = [92, 112, 165, 180];
    const a = [false, false, true, true];
    const { shown, take } = fitRow(w, a, 496, 4, 112);
    expect(shown).toEqual([true, true, true, true]);
    expect(take).toBe(561 - 496);
    // Unfiltered and the same widths: the same answer.
    expect(fitRow(w, [false, false, false, false], 496, 4, 112).shown).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });

  it("the loan always covers what stands, and never exceeds the give", () => {
    const w = [90, 120, 80, 140, 110];
    const a = [false, true, false, false, true];
    for (let available = 0; available <= 600; available += 7) {
      const { shown, take } = fitRow(w, a, available, 4, 112);
      expect(take).toBeGreaterThanOrEqual(0);
      expect(take).toBeLessThanOrEqual(112);
      const used = w.reduce(
        (sum, x, i) => (shown[i] ? sum + x + (sum > 0 ? 4 : 0) : sum),
        0,
      );
      expect(used).toBeLessThanOrEqual(available + take);
      // An active trigger still never folds while an inactive one stands.
      const activeFolded = a.some((x, i) => x && !shown[i]);
      const inactiveShown = a.some((x, i) => !x && shown[i]);
      expect(activeFolded && inactiveShown).toBe(false);
    }
  });
});

describe("viewIdFor and the „Alle“ tab", () => {
  it("never hands out alle", () => {
    expect(viewIdFor("Alle", [])).toBe("alle-2");
    expect(viewIdFor("All", [])).toBe("all-2");
  });

  it("moves a stored view with the id all to a free id, kept on the next save", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
    try {
      store.set(
        "aurora.listQuery.views.t",
        JSON.stringify([
          { id: "All", label: "A", params: "q=a" },
          { id: "all-2", label: "B", params: "q=b" },
        ]),
      );
      const s = createLocalViewStore("t");
      expect(s.list().map((v) => [v.id, v.label])).toEqual([
        ["all-3", "A"],
        ["all-2", "B"],
      ]);
      s.save({ id: "x", label: "X", params: "", scope: "personal" });
      expect(
        (
          JSON.parse(store.get("aurora.listQuery.views.t")!) as { id: string }[]
        ).map((v) => v.id),
      ).toEqual(["all-3", "all-2", "x"]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("skips a stored view with the reserved id alle", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
    try {
      store.set(
        "aurora.listQuery.views.t",
        JSON.stringify([
          { id: "alle", label: "A", params: "" },
          { id: "ok", label: "C", params: "" },
        ]),
      );
      expect(
        createLocalViewStore("t")
          .list()
          .map((v) => v.id),
      ).toEqual(["ok"]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("resolveDatePresets", () => {
  it("resolves against today and the Buchungsjahr passed in", () => {
    const p = resolveDatePresets(undefined, {
      scopeYear: 2026,
      today: "2026-10-28",
    });
    const by = Object.fromEntries(p.map((x) => [x.id, [x.von, x.bis]]));
    expect(by["this-month"]).toEqual(["2026-10-01", "2026-10-31"]);
    expect(by["last-month"]).toEqual(["2026-09-01", "2026-09-30"]);
    expect(by.quarter).toEqual(["2026-10-01", "2026-12-31"]);
    expect(by["last-30"]).toEqual(["2026-09-29", "2026-10-28"]);
    expect(by.year).toEqual(["2026-01-01", "2026-12-31"]);
  });

  it("offers only the Buchungsjahr when today lies in another year", () => {
    const p = resolveDatePresets(undefined, {
      scopeYear: 2025,
      today: "2026-10-28",
    });
    expect(p.map((x) => x.id)).toEqual(["year"]);
  });

  it("keeps last month and the last 30 days inside the Buchungsjahr in January", () => {
    const p = resolveDatePresets(undefined, {
      scopeYear: 2026,
      today: "2026-01-10",
    });
    expect(p.map((x) => x.id)).not.toContain("last-month");
    expect(p.find((x) => x.id === "last-30")).toMatchObject({
      von: "2026-01-01",
    });
  });

  it("marks the preset a range equals", () => {
    const p = resolveDatePresets(["year"], { scopeYear: 2026 });
    expect(presetFor(p, "2026-01-01", "2026-12-31")).toBe("year");
    expect(presetFor(p, "2026-01-01", "2026-12-30")).toBeNull();
  });
});

describe("view store", () => {
  it("survives a missing localStorage and skips malformed entries", () => {
    const store = createLocalViewStore("t");
    expect(store.list()).toEqual([]);
  });

  it("makes a readable, unique id from a German name", () => {
    expect(viewIdFor("Beitrag offen 2026", [])).toBe("beitrag-offen-2026");
    expect(viewIdFor("Größe & Maß", [])).toBe("grosse-mass");
    expect(viewIdFor("Zu prüfen", ["zu-prufen"])).toBe("zu-prufen-2");
  });
});

describe("acceptSuggestion", () => {
  function setup(search = "") {
    const navigate = vi.fn();
    const empty: ListQueryResult<unknown> = {
      rows: [],
      total: 0,
      totalAll: 0,
      page: 1,
      hasMore: false,
    };
    const q = createListQuery(
      LEDGER_DEF,
      new URL(`https://x.test/l${search}`),
      empty,
      {
        navigate,
        ctx: { scopeYear: 2026 },
      },
    );
    return { q, navigate };
  }

  it("moves the fragment from the search into the filter in one navigation", () => {
    const { q, navigate } = setup();
    q.setDraft("miete 12,50");
    const s = suggest(LEDGER_DEF, "miete 12,50", {
      format: DE,
      ctx: { scopeYear: 2026 },
    })[0]!;
    acceptSuggestion(q, s);
    expect(navigate).toHaveBeenCalledTimes(1);
    const [url, opts] = navigate.mock.calls[0]!;
    const params = new URL(url, "https://x.test").searchParams;
    expect(params.get("q")).toBe("miete");
    expect(params.get("betragMin")).toBe("1250");
    expect(params.get("betragMax")).toBe("1250");
    expect(opts.replace).toBe(false);
    q.destroy();
  });

  it("hands an „öffnen“ suggestion to the page", () => {
    const { q, navigate } = setup();
    const onOpen = vi.fn();
    acceptSuggestion(
      q,
      {
        kind: "open",
        id: "o",
        label: "AUS-2026-014",
        hint: "öffnen",
        href: "/x",
        consumes: "14",
      },
      onOpen,
    );
    expect(onOpen).toHaveBeenCalledWith("/x");
    expect(navigate).not.toHaveBeenCalled();
    q.destroy();
  });
});

describe("controller additions", () => {
  it("setFilters replaces every facet in one push", () => {
    const navigate = vi.fn();
    const empty: ListQueryResult<unknown> = {
      rows: [],
      total: 0,
      totalAll: 0,
      page: 1,
      hasMore: false,
    };
    const q = createListQuery(
      LEDGER_DEF,
      new URL("https://x.test/l?status=offen"),
      empty,
      { navigate },
    );
    q.setFilters({ belegFehlt: { kind: "flag", on: true } });
    const params = new URL(navigate.mock.calls[0]![0], "https://x.test")
      .searchParams;
    expect(params.get("status")).toBeNull();
    expect(params.get("belegFehlt")).toBe("true");
    expect(navigate.mock.calls[0]![1].replace).toBe(false);
    q.destroy();
  });

  it("compute answers a draft one frame later, after the keystroke painted", async () => {
    const navigate = vi.fn();
    const compute = vi.fn((s: { q: string }) => ({
      rows: [],
      total: s.q.length,
      totalAll: 50,
      page: 1,
      hasMore: false,
    }));
    const empty: ListQueryResult<unknown> = {
      rows: [],
      total: 0,
      totalAll: 50,
      page: 1,
      hasMore: false,
    };
    const q = createListQuery(LEDGER_DEF, new URL("https://x.test/l"), empty, {
      navigate,
      compute,
    });
    q.setDraft("abc");
    // The letter paints first: the last answer stays, marked pending.
    expect(q.get().draft).toBe("abc");
    expect(q.get().result.total).toBe(0);
    expect(q.get().pending).toBe(true);
    // Keystrokes inside the frame coalesce into one answer.
    q.setDraft("abcd");
    await new Promise((r) => setTimeout(r, 10));
    expect(q.get().result.total).toBe(4);
    expect(q.get().pending).toBe(false);
    expect(compute.mock.calls.filter(([s]) => s.q === "abc")).toHaveLength(0);
    q.destroy();
  });

  it("compute answers at once with deferDraft off, and a commit never waits", () => {
    const compute = vi.fn((s: { q: string }) => ({
      rows: [],
      total: s.q.length,
      totalAll: 50,
      page: 1,
      hasMore: false,
    }));
    const empty: ListQueryResult<unknown> = {
      rows: [],
      total: 0,
      totalAll: 50,
      page: 1,
      hasMore: false,
    };
    const off = createListQuery(
      LEDGER_DEF,
      new URL("https://x.test/l"),
      empty,
      {
        navigate: vi.fn(),
        compute,
        deferDraft: false,
      },
    );
    off.setDraft("abc");
    expect(off.get().result.total).toBe(3);
    expect(off.get().pending).toBe(false);
    off.destroy();

    const on = createListQuery(LEDGER_DEF, new URL("https://x.test/l"), empty, {
      navigate: vi.fn(),
      compute,
    });
    on.setDraft("ab");
    on.flushSearch();
    expect(on.get().result.total).toBe(2);
    expect(on.get().pending).toBe(false);
    on.destroy();
  });
});

describe("deadFacets", () => {
  const scope = {
    kategorie: { miete: 0, porto: 0 },
    mitglied: { a: 0 },
    belegFehlt: { true: 0 },
    art: { ausgabe: 0, einnahme: 0 },
    status: { offen: 0 },
  };

  it.each([
    ["a counted enum whose every option counts 0", "kategorie", true],
    ["an entity facet of zeros", "mitglied", true],
    ["a flag of zeros", "belegFehlt", true],
    ["the quick row's own facet", "status", false],
    ["a range facet (it has no counts)", "betrag", false],
  ])("%s → dead: %s", (_name, key, dead) => {
    expect(deadFacets(LEDGER_DEF, emptyState(), scope).has(key)).toBe(dead);
  });

  it("never hides a facet that is picked", () => {
    const state = {
      ...emptyState(),
      filters: { kategorie: { kind: "enum" as const, values: ["miete"] } },
    };
    expect(deadFacets(LEDGER_DEF, state, scope).has("kategorie")).toBe(false);
  });

  it("skips an enum that does not count", () => {
    const def = {
      ...LEDGER_DEF,
      facets: LEDGER_DEF.facets.map((f) =>
        f.key === "art" ? { ...f, counts: false } : f,
      ),
    } as typeof LEDGER_DEF;
    expect(deadFacets(def, emptyState(), scope).has("art")).toBe(false);
    expect(deadFacets(LEDGER_DEF, emptyState(), scope).has("art")).toBe(true);
  });

  it("hides nothing while the scope's counts are unknown", () => {
    expect(deadFacets(LEDGER_DEF, emptyState(), undefined).size).toBe(0);
    expect(deadFacets(LEDGER_DEF, emptyState(), {}).size).toBe(0);
  });

  it("keeps a facet with one option that still counts", () => {
    expect(
      deadFacets(LEDGER_DEF, emptyState(), {
        kategorie: { miete: 0, porto: 1 },
      }).has("kategorie"),
    ).toBe(false);
  });
});

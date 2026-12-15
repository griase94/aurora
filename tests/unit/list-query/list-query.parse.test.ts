// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  emptyState,
  isCountOnly,
  isViewDirty,
  isViewId,
  normaliseQ,
  ALL_VIEW_ID,
  ownedParams,
  parse,
  serialize,
  viewState,
  withState,
} from "@aurora/svelte/query";
import type { ListQueryState } from "@aurora/svelte/query";
import { LEDGER_DEF as DEF, UUID_A, UUID_B } from "./defs.js";

const full: ListQueryState = {
  q: "anna 12,50",
  filters: {
    status: { kind: "enum", values: ["offen", "geprueft"] },
    kategorie: { kind: "enum", values: ["Porto & Versand"] },
    art: { kind: "enum", values: ["ausgabe"] },
    mitglied: { kind: "entity", ids: [UUID_A] },
    betrag: { kind: "money-range", min: 1250, max: 99999 },
    datum: { kind: "date-range", von: "2026-01-01", bis: "2026-03-31" },
    belegFehlt: { kind: "flag", on: true },
  },
  sort: "betrag",
  dir: "desc",
  page: 3,
};

describe("parse and serialize", () => {
  it("round-trip every facet kind", () => {
    expect(parse(DEF, serialize(DEF, full))).toEqual(full);
  });

  it("round-trip the empty state to an empty URL", () => {
    expect(serialize(DEF, emptyState()).toString()).toBe("");
    expect(parse(DEF, "")).toEqual(emptyState());
  });

  it("write params in one canonical order, so equal states give equal URLs", () => {
    const a = parse(DEF, "belegFehlt=true&q=x&status=offen");
    const b = parse(DEF, "status=offen&q=x&belegFehlt=true");
    expect(serialize(DEF, a).toString()).toBe(serialize(DEF, b).toString());
    expect(serialize(DEF, a).toString()).toBe(
      "q=x&status=offen&belegFehlt=true",
    );
  });

  it("keep money in integer cents in the URL", () => {
    expect(serialize(DEF, full).get("betragMin")).toBe("1250");
  });

  it("encode a runtime option with URL-unsafe characters", () => {
    const url = serialize(DEF, full).toString();
    expect(url).toContain("kategorie=Porto+%26+Versand");
    expect(parse(DEF, url).filters["kategorie"]).toEqual({
      kind: "enum",
      values: ["Porto & Versand"],
    });
  });
});

describe("parse drops what is invalid, never guesses", () => {
  it.each([
    ["status=unbekannt", {}],
    [
      "status=offen,unbekannt,offen",
      { status: { kind: "enum", values: ["offen"] } },
    ],
    ["art=ausgabe,einnahme", { art: { kind: "enum", values: ["ausgabe"] } }],
    ["mitglied=not-a-uuid", {}],
    [
      `mitglied=${UUID_A},${UUID_B}`,
      { mitglied: { kind: "entity", ids: [UUID_A] } },
    ],
    ["betragMin=12,50", {}],
    ["betragMin=1.5", {}],
    ["betragMin=5000&betragMax=100", {}],
    ["betragMax=100", { betrag: { kind: "money-range", max: 100 } }],
    ["datumFrom=2026-02-30", {}],
    ["datumFrom=2026-03-01&datumTo=2026-02-01", {}],
    [
      "datumTo=2026-02-28",
      { datum: { kind: "date-range", bis: "2026-02-28" } },
    ],
    ["belegFehlt=yes", {}],
    ["belegFehlt=1", { belegFehlt: { kind: "flag", on: true } }],
  ])("%s", (url, filters) => {
    expect(parse(DEF, url).filters).toEqual(filters);
  });

  it("caps q at 200 characters and strips control characters", () => {
    expect(parse(DEF, `q=${"x".repeat(300)}`).q).toHaveLength(200);
    expect(normaliseQ("  anna\u0000\tmüller  ")).toBe("anna müller");
  });

  it("reads page 1-based: page=0, garbage and negatives read as 1", () => {
    expect(parse(DEF, "page=0").page).toBe(1);
    expect(parse(DEF, "page=-3").page).toBe(1);
    expect(parse(DEF, "page=abc").page).toBe(1);
    expect(parse(DEF, "page=4").page).toBe(4);
    expect(parse(DEF, "page=999999").page).toBe(1000);
  });

  it("accepts only declared sort keys and fills the declared direction", () => {
    expect(parse(DEF, "sort=hack").sort).toBeUndefined();
    expect(parse(DEF, "sort=datum")).toMatchObject({
      sort: "datum",
      dir: "desc",
    });
    expect(parse(DEF, "sort=datum&dir=up")).toMatchObject({ dir: "desc" });
  });

  it("ignores unknown params", () => {
    expect(parse(DEF, "foo=bar&year=2026&view=matrix")).toEqual(emptyState());
  });
});

describe("legacy keys and migrate", () => {
  it("parses a legacy key into its facet and serializes only the new one", () => {
    const state = parse(DEF, "filter=geprueft");
    expect(state.filters["status"]).toEqual({
      kind: "enum",
      values: ["geprueft"],
    });
    expect(withState(DEF, state, "filter=geprueft&year=2026")).toBe(
      "?year=2026&status=geprueft",
    );
  });

  it("runs the def's migrate hook first, without mutating the input", () => {
    const input = new URLSearchParams("tab=offen");
    const def = {
      ...DEF,
      migrate: (p: URLSearchParams) => {
        const out = new URLSearchParams(p);
        if (out.get("tab") === "offen") out.set("status", "offen");
        return out;
      },
    };
    expect(parse(def, input).filters["status"]).toEqual({
      kind: "enum",
      values: ["offen"],
    });
    expect(input.has("status")).toBe(false);
  });
});

describe("views (?ansicht=)", () => {
  it("applies a built-in view", () => {
    expect(parse(DEF, "ansicht=zu-pruefen")).toEqual({
      ...emptyState(),
      filters: { status: { kind: "enum", values: ["offen"] } },
      view: "zu-pruefen",
    });
  });

  it("lets explicit params beat the view, and marks the view geändert", () => {
    const state = parse(DEF, "ansicht=zu-pruefen&status=abgelehnt");
    expect(state.filters["status"]).toEqual({
      kind: "enum",
      values: ["abgelehnt"],
    });
    expect(isViewDirty(DEF, state)).toBe(true);
    expect(isViewDirty(DEF, parse(DEF, "ansicht=zu-pruefen&page=2"))).toBe(
      false,
    );
  });

  it("drops an unknown view id and reads custom views from storage", () => {
    expect(parse(DEF, "ansicht=gibts-nicht").view).toBeUndefined();
    const custom = [{ id: "meine", params: "q=porto" }];
    expect(parse(DEF, "ansicht=meine", { customViews: custom })).toMatchObject({
      view: "meine",
      q: "porto",
    });
  });

  it("round-trips a view whose own facet was removed (view, remove, parse)", () => {
    const view = viewState(DEF, "zu-pruefen")!;
    const removed = { ...view, filters: {} };
    const params = serialize(DEF, removed);
    expect(params.toString()).toBe("ansicht=zu-pruefen&status=");
    const back = parse(DEF, params);
    expect(back).toEqual({ ...emptyState(), view: "zu-pruefen" });
    expect(isViewDirty(DEF, back)).toBe(true);
  });

  it("writes the cleared marker for a custom view only when it knows the view", () => {
    const custom = [{ id: "meine", params: "q=porto&belegFehlt=true" }];
    const state = { ...emptyState(), q: "porto", view: "meine" };
    expect(serialize(DEF, state, { customViews: custom }).toString()).toBe(
      "ansicht=meine&q=porto&belegFehlt=",
    );
    expect(
      parse(DEF, "ansicht=meine&q=porto&belegFehlt=", { customViews: custom }),
    ).toEqual(state);
  });

  it("never lets a view take the id of the all tab", () => {
    expect(ALL_VIEW_ID).toBe("all");
    expect(isViewId("all")).toBe(false);
    expect(isViewId("All")).toBe(false);
    expect(isViewId("all-2")).toBe(true);
    const custom = [{ id: "all", params: "status=offen" }];
    expect(parse(DEF, "ansicht=all", { customViews: custom }).view).toBe(
      undefined,
    );
    expect(serialize(DEF, emptyState()).has("ansicht")).toBe(false);
  });

  it("does not read the old ansicht=alle as the all view", () => {
    // `alle` is an unknown view id now: dropped, the other params stay.
    expect(parse(DEF, "ansicht=alle&q=x")).toEqual({ ...emptyState(), q: "x" });
    expect(parse(DEF, "ansicht=all&q=x")).toEqual({ ...emptyState(), q: "x" });
  });

  it("never touches Mitglieder's ?view=matrix", () => {
    expect(withState(DEF, viewState(DEF, "zu-pruefen")!, "view=matrix")).toBe(
      "?view=matrix&ansicht=zu-pruefen&status=offen",
    );
  });
});

describe("withState", () => {
  it("replaces owned params and keeps every other param", () => {
    expect(
      withState(DEF, full, "year=2026&q=old&betragMin=1&lens=sphaere"),
    ).toBe(
      `?year=2026&lens=sphaere&${serialize(DEF, full).toString().replaceAll("%2C", ",")}`,
    );
  });

  it("writes list commas literally and still parses them back", () => {
    const href = withState(DEF, full);
    expect(href).toContain("status=offen,geprueft");
    expect(parse(DEF, href.slice(1))).toEqual(full);
  });

  it("returns an empty string for an empty URL", () => {
    expect(withState(DEF, emptyState(), "page=4")).toBe("");
  });

  it("owns every facet's params, legacy names included", () => {
    const owned = ownedParams(DEF);
    for (const p of [
      "q",
      "ansicht",
      "sort",
      "dir",
      "page",
      "filter",
      "betragMin",
      "datumTo",
      "belegFehlt",
    ]) {
      expect(owned.has(p), p).toBe(true);
    }
    expect(owned.has("view")).toBe(false);
    expect(owned.has("year")).toBe(false);
  });
});

it("recognises the phone sheet's count-only request", () => {
  expect(isCountOnly("q=x&count=1")).toBe(true);
  expect(isCountOnly("q=x")).toBe(false);
});

describe("date-range URL words", () => {
  const range: ListQueryState = {
    ...emptyState(),
    filters: {
      datum: { kind: "date-range", von: "2026-01-01", bis: "2026-03-31" },
    },
  };

  it("round-trips <key>From and <key>To", () => {
    const url = "datumFrom=2026-01-01&datumTo=2026-03-31";
    expect(serialize(DEF, range).toString()).toBe(url);
    expect(parse(DEF, url)).toEqual(range);
  });

  it("does not read the old German <key>Von and <key>Bis", () => {
    expect(parse(DEF, "datumVon=2026-01-01&datumBis=2026-03-31")).toEqual(
      emptyState(),
    );
    expect(parse(DEF, "datumVon=2025-01-01&datumTo=2026-03-31")).toEqual({
      ...emptyState(),
      filters: { datum: { kind: "date-range", bis: "2026-03-31" } },
    });
  });

  it("owns From and To only, so withState keeps a stale German word as foreign", () => {
    const owned = ownedParams(DEF);
    for (const p of ["datumFrom", "datumTo"])
      expect(owned.has(p), p).toBe(true);
    for (const p of ["datumVon", "datumBis"])
      expect(owned.has(p), p).toBe(false);
    expect(withState(DEF, range, "datumVon=2020-01-01&year=1")).toBe(
      "?datumVon=2020-01-01&year=1&datumFrom=2026-01-01&datumTo=2026-03-31",
    );
  });

  it("reads a legacy key with the neutral words", () => {
    const legacy = {
      ...DEF,
      facets: DEF.facets.map((f) =>
        f.kind === "date-range" ? { ...f, legacyKeys: ["day"] } : f,
      ),
    } as typeof DEF;
    expect(
      parse(legacy, "dayFrom=2026-01-01&dayTo=2026-03-31").filters["datum"],
    ).toEqual(range.filters["datum"]);
    expect(ownedParams(legacy).has("dayTo")).toBe(true);
  });

  it("keeps a view's date range under the neutral words", () => {
    const view = {
      id: "this-year",
      label: "This year",
      params: "datumFrom=2026-01-01&datumTo=2026-12-31",
    };
    const defV: typeof DEF = { ...DEF, views: [...(DEF.views ?? []), view] };
    const state = viewState(defV, "this-year")!;
    expect(serialize(defV, state).toString()).toBe(
      "ansicht=this-year&datumFrom=2026-01-01&datumTo=2026-12-31",
    );
    state.filters["datum"] = { kind: "date-range", bis: "2026-12-31" };
    const url = serialize(defV, state).toString();
    expect(url).toBe("ansicht=this-year&datumTo=2026-12-31&datumFrom=");
    const back = parse(defV, url);
    expect(back.filters["datum"]).toEqual({
      kind: "date-range",
      bis: "2026-12-31",
    });
    expect(isViewDirty(defV, back)).toBe(true);
  });
});

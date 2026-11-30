// @vitest-environment node
/**
 * A list's home: where it opens and where „Zurücksetzen“ returns. Most lists
 * open on everything; a facet with a `default` (the Inbox's „Offen“) opens on
 * that value and writes its key empty for „Alle“. Plus the follow-ups:
 * the reset keeps the sort, and an explicit empty current key beats a legacy
 * one.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  homeState,
  isHome,
  narrowingFacets,
  parse,
  serialize,
  withState,
} from "@aurora/svelte/query";
import {
  createListQuery,
  type ListQueryNavigate,
} from "@aurora/svelte/list-query";
import type {
  FacetValue,
  ListQueryDef,
  ListQueryResult,
} from "@aurora/svelte/query";
import { LEDGER_DEF } from "./defs.js";

/** A queue that opens on its open items, as the Inbox does. */
const QUEUE: ListQueryDef = {
  key: "test-queue",
  mode: "server",
  search: {
    fields: [{ key: "bezeichnung", label: "Bezeichnung", kind: "text" }],
  },
  facets: [
    {
      kind: "enum",
      key: "status",
      label: "Status",
      quick: true,
      multiple: false,
      default: ["Offen"],
      options: [
        { value: "Offen", label: "Offen" },
        { value: "Geprüft", label: "Freigegeben" },
        { value: "Abgelehnt", label: "Abgelehnt" },
      ],
    },
    { kind: "flag", key: "belegFehlt", label: "Beleg fehlt" },
  ],
  sort: [
    { key: "submittedAt", label: "Eingereicht", dir: "desc" },
    { key: "betrag", label: "Betrag", dir: "desc" },
  ],
  views: [
    { id: "ohne-beleg", label: "Ohne Beleg", params: "belegFehlt=true" },
    {
      id: "abgelehnt",
      label: "Abgelehnt",
      params: "status=Abgelehnt",
    },
  ],
  noun: { one: "Auslage", many: "Auslagen" },
};

const OFFEN: FacetValue = { kind: "enum", values: ["Offen"] };

const result = (n = 500): ListQueryResult<unknown> => ({
  rows: [],
  total: n,
  totalAll: n,
  page: 1,
  hasMore: false,
});

function setup(def: ListQueryDef, search: string) {
  const calls: { url: string; replace: boolean }[] = [];
  const navigate: ListQueryNavigate = (url, o) => {
    calls.push({ url, replace: o.replace });
  };
  const q = createListQuery(
    def,
    new URL(`https://app.test/app/x${search}`),
    result(),
    { navigate },
  );
  const land = () =>
    q.update(new URL(`https://app.test${calls.at(-1)!.url}`), result());
  return { q, calls, land };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("the reset keeps the sort", () => {
  it("clears search, facets and view, and keeps sort, dir and foreign params", () => {
    const { q, calls } = setup(
      LEDGER_DEF,
      "?status=offen&sort=betrag&dir=asc&year=2026&q=porto",
    );
    q.reset();
    expect(calls.at(-1)).toEqual({
      url: "/app/x?year=2026&sort=betrag&dir=asc",
      replace: false,
    });
    expect(q.get().state).toMatchObject({ q: "", filters: {}, sort: "betrag" });
  });

  it("a reset without a sort writes none", () => {
    const { q, calls } = setup(LEDGER_DEF, "?status=offen&year=2026");
    q.reset();
    expect(calls.at(-1)!.url).toBe("/app/x?year=2026");
  });
});

describe("an explicit empty current key beats a legacy key", () => {
  it("?filter=offen&status= reads as status cleared", () => {
    expect(parse(LEDGER_DEF, "filter=offen&status=").filters).toEqual({});
  });

  it("the legacy key still works alone", () => {
    expect(parse(LEDGER_DEF, "filter=offen").filters["status"]).toEqual({
      kind: "enum",
      values: ["offen"],
    });
  });
});

describe("a facet with a home value", () => {
  it("opens on its default when the URL names it not at all", () => {
    expect(parse(QUEUE, "").filters["status"]).toEqual(OFFEN);
    expect(isHome(QUEUE, parse(QUEUE, ""))).toBe(true);
  });

  it("an explicit value is kept, the default written nowhere", () => {
    const s = parse(QUEUE, "status=Offen");
    expect(s.filters["status"]).toEqual(OFFEN);
    expect(serialize(QUEUE, s).toString()).toBe("");
    const g = parse(QUEUE, "status=Gepr%C3%BCft");
    expect(serialize(QUEUE, g).get("status")).toBe("Geprüft");
    expect(isHome(QUEUE, g)).toBe(false);
  });

  it("„Alle“ is the key written empty, and reads back as every option", () => {
    const all = { ...homeState(QUEUE), filters: {} };
    expect(serialize(QUEUE, all).toString()).toBe("status=");
    expect(parse(QUEUE, "status=").filters).toEqual({});
    expect(isHome(QUEUE, parse(QUEUE, "status="))).toBe(false);
  });

  it("a value it does not know falls back to the default, as the old route did", () => {
    expect(parse(QUEUE, "status=foo").filters["status"]).toEqual(OFFEN);
  });

  it("round-trips every state", () => {
    for (const url of [
      "",
      "status=",
      "status=Abgelehnt",
      "belegFehlt=true",
      "status=&belegFehlt=true",
    ]) {
      const s = parse(QUEUE, url);
      expect(parse(QUEUE, serialize(QUEUE, s))).toEqual(s);
    }
  });

  it("under a view that sets it, the home value is written out", () => {
    const s = {
      ...parse(QUEUE, "ansicht=abgelehnt"),
      filters: { status: OFFEN },
    };
    const p = serialize(QUEUE, s);
    expect(p.get("status")).toBe("Offen");
    expect(parse(QUEUE, p).filters["status"]).toEqual(OFFEN);
  });

  it("a view that does not set it keeps the default under it", () => {
    expect(parse(QUEUE, "ansicht=ohne-beleg").filters).toEqual({
      status: OFFEN,
      belegFehlt: { kind: "flag", on: true },
    });
  });

  it("only what narrows past the home counts as a filter", () => {
    expect(narrowingFacets(QUEUE, parse(QUEUE, ""))).toEqual([]);
    expect(
      narrowingFacets(QUEUE, parse(QUEUE, "status=&belegFehlt=true")),
    ).toEqual(["belegFehlt"]);
    expect(narrowingFacets(QUEUE, parse(QUEUE, "status=Abgelehnt"))).toEqual([
      "status",
    ]);
  });

  it("Zurücksetzen and the „Alle“ view go home, not to every option", () => {
    const { q, calls, land } = setup(
      QUEUE,
      "?status=Abgelehnt&belegFehlt=true&sort=betrag&dir=desc",
    );
    q.reset();
    expect(calls.at(-1)!.url).toBe("/app/x?sort=betrag&dir=desc");
    land();
    expect(q.get().state.filters["status"]).toEqual(OFFEN);
    q.setView("abgelehnt");
    land();
    // A view brings its own sort (none here); „Alle“ reads in that one.
    q.setView(null);
    expect(calls.at(-1)!.url).toBe("/app/x");
    expect(q.get().state.filters["status"]).toEqual(OFFEN);
  });

  it("choosing „Alle“ on the quick row writes the key empty, and Back-safe links keep foreign params", () => {
    const { q, calls } = setup(QUEUE, "?year=2026");
    q.setFilter("status", null);
    expect(calls.at(-1)!.url).toBe("/app/x?year=2026&status=");
    expect(withState(QUEUE, homeState(QUEUE), "year=2026&status=")).toBe(
      "?year=2026",
    );
  });

  it("a list that opens on a default is never quiet: its filter must show", () => {
    const q = createListQuery(
      QUEUE,
      new URL("https://app.test/app/x"),
      result(3),
      {
        navigate: () => {},
      },
    );
    expect(q.get().tier).not.toBe("quiet");
  });
});

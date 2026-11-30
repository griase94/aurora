// @vitest-environment node
/**
 * The rules of the core: the result line's „von“ counts
 * against the quick row's scope, a URL that IS a view lights it, a query of
 * punctuation is no query, a facet with one option offers no choice, and an
 * amount typed with the row's sign still finds the row.
 */
import { describe, expect, it } from "vitest";
import {
  matchView,
  normaliseQ,
  parse,
  buildIndex,
  runClientQuery,
  readToken,
} from "@aurora/svelte/query";
import { offersChoice } from "@aurora/svelte/list-query";
import type { ListQueryDef } from "@aurora/svelte/query";

interface Row {
  id: string;
  name: string;
  status: "offen" | "zu";
  beleg: boolean;
}

const DEF: ListQueryDef = {
  key: "t",
  mode: "client",
  search: { fields: [{ key: "name", label: "Name", kind: "text" }] },
  facets: [
    {
      kind: "enum",
      key: "status",
      label: "Status",
      quick: true,
      multiple: false,
      default: ["offen"],
      options: [
        { value: "offen", label: "Offen" },
        { value: "zu", label: "Zu" },
      ],
    },
    { kind: "flag", key: "beleg", label: "Beleg fehlt" },
    {
      kind: "enum",
      key: "art",
      label: "Art",
      options: [{ value: "a", label: "A" }],
    },
    { kind: "enum", key: "projekt", label: "Projekt", options: "runtime" },
  ],
  views: [{ id: "ohne-beleg", label: "Beleg fehlt", params: "beleg=true" }],
  noun: { one: "Zeile", many: "Zeilen" },
};

const ROWS: Row[] = [
  { id: "1", name: "Anna", status: "offen", beleg: true },
  { id: "2", name: "Anton", status: "offen", beleg: false },
  { id: "3", name: "Berta", status: "offen", beleg: false },
  { id: "4", name: "Anja", status: "zu", beleg: true },
];
const index = buildIndex(DEF, ROWS);

describe("totalScope: the quick row's own scope", () => {
  it("counts the quick row alone when a search narrows beyond it", () => {
    const r = runClientQuery(index, parse(DEF, "?q=An"));
    expect(r.total).toBe(2);
    expect(r.totalScope).toBe(3);
    expect(r.totalAll).toBe(4);
  });
  it("equals the total when only the quick row narrows", () => {
    const r = runClientQuery(index, parse(DEF, "?status=zu"));
    expect(r.totalScope).toBe(1);
    expect(r.total).toBe(1);
  });
});

describe("matchView: a URL that is a view lights it", () => {
  it("names the view whose question the URL asks, whatever the sort", () => {
    expect(matchView(DEF, parse(DEF, "?beleg=true"))).toBe("ohne-beleg");
  });
  it("names none when the question differs", () => {
    expect(matchView(DEF, parse(DEF, "?beleg=true&q=x"))).toBeUndefined();
    expect(matchView(DEF, parse(DEF, ""))).toBeUndefined();
  });
});

describe("normaliseQ", () => {
  it("drops a query of punctuation alone", () => {
    expect(normaliseQ("%")).toBe("");
    expect(normaliseQ(" _ \\\\ ")).toBe("");
    expect(parse(DEF, "?q=%25").q).toBe("");
  });
  it("keeps a query with a letter or a digit", () => {
    expect(normaliseQ("a%")).toBe("a%");
    expect(normaliseQ("-12")).toBe("-12");
  });
});

describe("offersChoice", () => {
  const state = parse(DEF, "");
  it("leaves out an enum facet with fewer than two options", () => {
    expect(offersChoice(DEF.facets[2]!, state)).toBe(false);
    expect(
      offersChoice(DEF.facets[3]!, state, {
        projekt: [{ value: "p", label: "P" }],
      }),
    ).toBe(false);
  });
  it("keeps it while a value is set, and keeps unknown runtime options", () => {
    expect(offersChoice(DEF.facets[2]!, parse(DEF, "?art=a"))).toBe(true);
    expect(offersChoice(DEF.facets[3]!, state)).toBe(true);
    expect(offersChoice(DEF.facets[1]!, state)).toBe(true);
  });
});

describe("an amount as the row prints it", () => {
  it("reads past a leading minus, U+2212 or a plus", () => {
    for (const raw of ["−12,50", "-12,50", "+12,50"]) {
      expect(readToken(raw).interpretations).toContainEqual({
        kind: "money",
        cents: 1250,
      });
    }
  });
});

// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  parse,
  buildIndex,
  hiddenMatches,
  matches,
  runClientQuery,
  tokenize,
} from "@aurora/svelte/query";
import {
  A,
  AUSLAGEN_DEF,
  CORPUS_AUSLAGEN,
  CORPUS_MEMBERS,
  M,
  MEMBER_DEF,
  auslageRow,
  memberRow,
} from "./match-table.js";

const auslagen = buildIndex(AUSLAGEN_DEF, CORPUS_AUSLAGEN.map(auslageRow));
const members = buildIndex(MEMBER_DEF, CORPUS_MEMBERS.map(memberRow));

describe("facet counts are disjunctive", () => {
  it("counts a facet with its own selection removed", () => {
    const r = runClientQuery(auslagen, parse(AUSLAGEN_DEF, "status=offen"));
    // Ticking Offen leaves Geprüft and Abgelehnt counted as if it were not.
    expect(r.facetCounts!["status"]).toEqual({
      offen: 4,
      geprueft: 2,
      abgelehnt: 1,
    });
    // Other facets count within the Offen rows.
    expect(r.facetCounts!["belegFehlt"]).toEqual({ true: 1 });
  });

  it("counts every option of an unselected facet within the current rows", () => {
    const r = runClientQuery(members, parse(MEMBER_DEF, "q=muller"));
    expect(r.facetCounts!["rolle"]).toEqual({ kassenwart: 1, mitglied: 2 });
    expect(r.facetCounts!["status"]).toEqual({ aktiv: 2, ausgetreten: 1 });
  });

  it("applies search to every count", () => {
    const r = runClientQuery(
      auslagen,
      parse(AUSLAGEN_DEF, "q=mueller&status=geprueft"),
    );
    expect(r.facetCounts!["status"]).toEqual({ offen: 2, geprueft: 1 });
  });

  it("counts entity options by id", () => {
    const r = runClientQuery(auslagen, parse(AUSLAGEN_DEF, "q=sommerfest"));
    expect(r.facetCounts!["mitglied"]).toEqual({ [M.annaMueller]: 1 });
  });
});

describe("relax offers", () => {
  it("appear only at zero hits, at most two, the most hits first", () => {
    const r = runClientQuery(
      auslagen,
      parse(AUSLAGEN_DEF, "status=abgelehnt&belegFehlt=true&betragMin=100000"),
    );
    expect(r.total).toBe(0);
    // Without betrag: the abgelehnt Auslage without Beleg (1). Without status:
    // the Kabelbinder (1). Without belegFehlt: none.
    expect(r.relax).toEqual([
      { facetKey: "status", count: 1 },
      { facetKey: "betrag", count: 1 },
    ]);
  });

  it("say what the search alone finds and what clearing it would show", () => {
    // A typo: the words find nothing anywhere; the facets alone hold rows.
    const typo = runClientQuery(
      auslagen,
      parse(AUSLAGEN_DEF, "q=zzzqqq&status=offen"),
    );
    expect(typo.total).toBe(0);
    expect(typo.relax).toEqual([]);
    expect(typo.search).toEqual({ alone: 0, without: 4 });
    // Search alone: clearing it shows the whole collection.
    const alone = runClientQuery(auslagen, parse(AUSLAGEN_DEF, "q=zzzqqq"));
    expect(alone.search).toEqual({ alone: 0, without: alone.totalAll });
  });

  it("are absent when something matched", () => {
    const hit = runClientQuery(auslagen, parse(AUSLAGEN_DEF, "status=offen"));
    expect(hit.relax).toBeUndefined();
    expect(hit.search).toBeUndefined();
  });
});

describe("sum and continuation", () => {
  it("sums the matched rows in cents", () => {
    const r = runClientQuery(auslagen, parse(AUSLAGEN_DEF, "status=geprueft"));
    expect(r.sumCents).toBe(1200 + 125_000);
  });

  it("splits a mixed list into plus and minus", () => {
    const def = {
      ...AUSLAGEN_DEF,
      sum: {
        split: "kind" as const,
        field: "betragCents",
        kindKey: "status",
        plus: ["geprueft"],
      },
    };
    const r = runClientQuery(
      buildIndex(def, CORPUS_AUSLAGEN.map(auslageRow)),
      parse(def, ""),
    );
    expect(r.sumCents).toEqual({
      plus: 126_200,
      minus: 1250 + 3480 + 99 + 1205 + 4500,
    });
  });

  it("cuts rows to the continuation's window and says whether more follow", () => {
    const def = { ...AUSLAGEN_DEF, pageSize: 3 };
    const index = buildIndex(def, CORPUS_AUSLAGEN.map(auslageRow));
    const p1 = runClientQuery(index, parse(def, ""));
    expect([p1.rows.length, p1.total, p1.hasMore]).toEqual([3, 7, true]);
    // B and C: the depth.
    const p3 = runClientQuery(index, parse(def, "page=3"), {
      continuation: "B",
    });
    expect([p3.rows.length, p3.hasMore]).toEqual([7, false]);
    // A: the third page alone.
    const a3 = runClientQuery(index, parse(def, "page=3"), {
      continuation: "A",
    });
    expect([a3.rows.length, a3.offset, a3.hasMore]).toEqual([1, 6, false]);
  });

  it("sorts by a declared key, nulls last, German collation", () => {
    const def = { ...MEMBER_DEF, sort: [{ key: "nachname", label: "Name" }] };
    const r = runClientQuery(
      buildIndex(def, CORPUS_MEMBERS.map(memberRow)),
      parse(def, "sort=nachname"),
    );
    const names = r.rows.map((m) => m.nachname);
    expect(names.slice(0, 3)).toEqual(["Ångström", "Böhm", "Groß"]);
  });
});

describe("matches and hiddenMatches", () => {
  it("matches one row without an index", () => {
    const row = auslageRow(CORPUS_AUSLAGEN[0]!);
    expect(matches(AUSLAGEN_DEF, parse(AUSLAGEN_DEF, "q=AUS-14"), row)).toBe(
      true,
    );
    expect(matches(AUSLAGEN_DEF, parse(AUSLAGEN_DEF, "q=AUS-15"), row)).toBe(
      false,
    );
  });

  it("names a hidden field the match was found in, and only then", () => {
    const anna = members.entries.find((e) => e.row.id === M.annaMueller)!;
    expect(
      hiddenMatches(members, anna, tokenize("99998"), ["vorname", "nachname"]),
    ).toEqual([{ key: "telefon", label: "Telefon", value: "089 99998 101" }]);
    // "muller" is visible in the name, so the e-mail is not called out.
    expect(
      hiddenMatches(members, anna, tokenize("muller"), ["vorname", "nachname"]),
    ).toEqual([]);
  });

  it("treats a timestamp as its Berlin day", () => {
    const silvester = auslagen.entries.find((e) => e.row.id === A.silvester)!;
    expect(silvester.dates).toEqual(["2026-12-31", "2027-01-01"]);
  });
});

describe("the default order and a flag's reach", () => {
  it("a state without a sort answers in the def's default order", () => {
    const names = (def: typeof MEMBER_DEF) =>
      runClientQuery(
        buildIndex(def, CORPUS_MEMBERS.map(memberRow)),
        parse(def, ""),
      ).rows.map((r) => r.nachname);
    const asc = names({
      ...MEMBER_DEF,
      defaultSort: { key: "nachname", dir: "asc" },
    });
    const collator = new Intl.Collator("de", {
      sensitivity: "base",
      numeric: true,
    });
    expect(new Set(asc).size).toBeGreaterThan(2);
    expect(asc).toEqual([...asc].sort(collator.compare));
    const desc = names({
      ...MEMBER_DEF,
      defaultSort: { key: "nachname", dir: "desc" },
    });
    // Ties (Muller, Müller under base sensitivity) keep their index order.
    for (let k = 1; k < desc.length; k++)
      expect(collator.compare(desc[k - 1]!, desc[k]!)).toBeGreaterThanOrEqual(
        0,
      );
  });

  it("a host comparator for the default key orders the opened list too", () => {
    const def = {
      ...MEMBER_DEF,
      sort: [{ key: "nachname", label: "Name A–Z", dir: "asc" as const }],
      defaultSort: { key: "nachname", dir: "asc" as const },
    };
    // A comparator the collator would never produce: by length, then text.
    const byLength = (
      a: ReturnType<typeof memberRow>,
      b: ReturnType<typeof memberRow>,
    ) =>
      String(a.nachname).length - String(b.nachname).length ||
      String(a.nachname).localeCompare(String(b.nachname), "de");
    const index = buildIndex(def, CORPUS_MEMBERS.map(memberRow));
    const options = { compare: { nachname: byLength } };
    const opened = runClientQuery(index, parse(def, ""), options).rows;
    const picked = runClientQuery(
      index,
      parse(def, "sort=nachname"),
      options,
    ).rows;
    expect(opened.map((r) => r.id)).toEqual(picked.map((r) => r.id));
    expect(opened.map((r) => r.nachname)).toEqual(
      [...opened].sort(byLength).map((r) => r.nachname),
    );
  });

  it("a flag matches and counts only rows it applies to (false or null never match)", () => {
    const def = { ...AUSLAGEN_DEF };
    const rows = [
      { ...auslageRow(CORPUS_AUSLAGEN[0]!), belegFehlt: true },
      { ...auslageRow(CORPUS_AUSLAGEN[1]!), belegFehlt: false },
      { ...auslageRow(CORPUS_AUSLAGEN[2]!), belegFehlt: null },
    ];
    const r = runClientQuery(
      buildIndex(def, rows),
      parse(def, "belegFehlt=true"),
    );
    expect(r.total).toBe(1);
    expect(r.facetCounts!["belegFehlt"]).toEqual({ true: 1 });
  });
});

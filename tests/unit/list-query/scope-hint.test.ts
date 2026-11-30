/**
 * Every def the kit ships: the placeholder never promises a field the
 * search does not look in, and every search field and facet key is answered
 * by the def's row getter on the large fixture (a key no row carries would
 * be a facet that can only ever say zero).
 */
import { describe, it, expect } from "vitest";
import {
  PLACEHOLDER_MAX,
  fitPlaceholder,
  hintLabels,
  placeholderHint,
  scopeHint,
} from "@aurora/svelte/list-query";
import {
  KIT_FEED_DEF,
  KIT_INBOX_DEF,
  KIT_MEMBERS_DEF,
  auslageGet,
  feedGet,
  kitVerein,
  memberGet,
} from "../../../apps/docs/src/lib/kit/fixtures/list-query/defs.js";
import type { FieldGetter, ListQueryDef } from "@aurora/svelte/query";

const v = kitVerein();
const presets: [ListQueryDef, readonly unknown[], FieldGetter<unknown>][] = [
  [KIT_MEMBERS_DEF, v.verein.members, memberGet as FieldGetter<unknown>],
  [KIT_INBOX_DEF, v.verein.auslagen, auslageGet as FieldGetter<unknown>],
  [KIT_FEED_DEF, v.verein.feed, feedGet as FieldGetter<unknown>],
];

describe.each(presets)("kit preset %#", (def, rows, get) => {
  it(`${def.key}: the scope hint names declared search fields only`, () => {
    const declared = new Set(def.search?.fields.map((f) => f.label));
    const hint = scopeHint(def);
    expect(hint).not.toBe("");
    for (const label of hint.split(", "))
      expect(declared.has(label), label).toBe(true);
  });

  it(`${def.key}: the placeholder fits its field without truncating`, () => {
    const placeholder = placeholderHint(def);
    expect(placeholder.length).toBeLessThanOrEqual(PLACEHOLDER_MAX);
    const short = hintLabels(def, { short: true }).join(", ");
    expect(short.startsWith(placeholder)).toBe(true);
    // Never a trailing „…“: it read as text cut off; the title names all.
    expect(placeholder.endsWith("…")).toBe(false);
  });

  it(`${def.key}: every search field is carried by some row`, () => {
    for (const f of def.search?.fields ?? []) {
      expect(
        rows.some((r) => get(r, f.key) !== undefined && get(r, f.key) !== null),
        f.key,
      ).toBe(true);
    }
  });
});

describe("fitPlaceholder", () => {
  const labels = ["AUS-Nr", "Bezahlt von", "Bezeichnung", "Wofür"];
  const by = (n: number) => (t: string) => t.length <= n;
  it("names as many leading fields as the field holds, with no „…“", () => {
    expect(fitPlaceholder(labels, by(36))).toBe(
      "AUS-Nr, Bezahlt von, Bezeichnung",
    );
    expect(fitPlaceholder(labels, by(22))).toBe("AUS-Nr, Bezahlt von");
    expect(fitPlaceholder(labels, by(3))).toBe("");
  });
  it("names every field when they all fit", () => {
    expect(fitPlaceholder(labels, by(40))).toBe(
      "AUS-Nr, Bezahlt von, Bezeichnung, Wofür",
    );
    expect(fitPlaceholder(["Name", "E-Mail", "Telefon"], by(40))).toBe(
      "Name, E-Mail, Telefon",
    );
  });
});

describe("hint order", () => {
  it("names the ID, the person, the amount and the date before free text", () => {
    expect(hintLabels(KIT_INBOX_DEF, { short: true })).toEqual([
      "AUS-Nr",
      "Person",
      "Betrag",
      "Datum",
      "Bezeichnung",
      "Wofür",
    ]);
  });
  it("in a 25rem field (about 40 characters) the Inbox hint names Betrag", () => {
    const text = fitPlaceholder(
      hintLabels(KIT_INBOX_DEF, { short: true }),
      (t) => t.length <= 40,
    );
    expect(text).toContain("Betrag");
  });
  it("the full description keeps every declared label", () => {
    expect(scopeHint(KIT_INBOX_DEF).split(", ").sort()).toEqual(
      KIT_INBOX_DEF.search!.fields.map((f) => f.label).sort(),
    );
  });
});

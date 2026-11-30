// @vitest-environment node
/**
 * The large-Verein fixture: deterministic, the promised sizes, and the
 * awkward names the fold has to survive.
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  LARGE_VEREIN_TODAY,
  LARGE_VEREIN_YEAR,
  largeVerein,
} from "../../../apps/docs/src/lib/kit/fixtures/list-query/large-verein.js";
import { createRng } from "../../../apps/docs/src/lib/kit/fixtures/list-query/prng.js";

const verein = largeVerein();
const hash = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");

describe("largeVerein", () => {
  it("has the default sizes", () => {
    expect(verein.members).toHaveLength(2000);
    expect(verein.auslagen).toHaveLength(1500);
    expect(verein.feed).toHaveLength(5000);
    expect(verein.invoices).toHaveLength(600);
    expect(verein.files).toHaveLength(1200);
  });

  it("is deterministic for a seed and different for another", () => {
    expect(hash(largeVerein())).toBe(hash(verein));
    expect(hash(largeVerein({ seed: 1 }).members)).not.toBe(
      hash(verein.members),
    );
  });

  it("slices: a smaller Verein is a prefix-shaped corpus of its own", () => {
    const small = largeVerein({
      members: 50,
      auslagen: 20,
      feed: 0,
      invoices: 0,
      files: 0,
    });
    expect(small.members).toHaveLength(50);
    expect(small.auslagen).toHaveLength(20);
    expect(small.feed).toEqual([]);
  });

  it("carries the names the fold must handle", () => {
    const names = new Set(verein.members.map((m) => m.nachname));
    for (const n of [
      "Müller",
      "Mueller",
      "Muller",
      "Weiß",
      "Weiss",
      "von Hohenzollern-Sigmaringen",
    ]) {
      expect(names.has(n), n).toBe(true);
    }
    expect(
      verein.members.some(
        (m) =>
          m.vorname === "Maximiliane" && m.nachname.includes("Hohenzollern"),
      ),
    ).toBe(true);
    expect(verein.feed.some((f) => (f.zweckbindung?.length ?? 0) > 100)).toBe(
      true,
    );
  });

  it("uses unique ids and unique, well-formed business IDs", () => {
    const ids = [
      ...verein.members,
      ...verein.auslagen,
      ...verein.feed,
      ...verein.invoices,
      ...verein.files,
    ].map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of [...verein.auslagen, ...verein.feed, ...verein.invoices]) {
      expect(r.businessId).toMatch(/^(AUS|A|E|S|RE)-\d{4}-\d{3,}$/);
    }
    const bids = [...verein.auslagen, ...verein.feed, ...verein.invoices].map(
      (r) => r.businessId,
    );
    expect(new Set(bids).size).toBe(bids.length);
  });

  it("keeps money in integer cents and dates in ISO", () => {
    for (const a of verein.auslagen) {
      expect(Number.isInteger(a.betragCents) && a.betragCents > 0).toBe(true);
      expect(a.rechnungsdatum).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(a.submittedAt.slice(0, 10)).toBe(a.rechnungsdatum);
    }
    for (const f of verein.feed)
      expect(Number.isInteger(f.betragCents)).toBe(true);
  });

  it("only uses drama-range phone numbers and reserved mail domains", () => {
    for (const m of verein.members) {
      if (m.telefon)
        expect(m.telefon).toMatch(
          /^(089 99998|030 23125|040 66969|069 90009) \d{3}$/,
        );
      if (m.email) expect(m.email).toMatch(/@example\.(org|com|net)$/);
    }
    const phones = verein.members.flatMap((m) =>
      m.telefon ? [m.telefon] : [],
    );
    expect(new Set(phones).size).toBe(phones.length);
  });

  it("spreads rows over the scope year and the two before it", () => {
    const years = new Set(verein.auslagen.map((a) => a.businessId.slice(4, 8)));
    expect([...years].sort()).toEqual(
      [LARGE_VEREIN_YEAR - 2, LARGE_VEREIN_YEAR - 1, LARGE_VEREIN_YEAR].map(
        String,
      ),
    );
  });

  it("links member Auslagen to existing members", () => {
    const memberIds = new Set(verein.members.map((m) => m.id));
    for (const a of verein.auslagen) {
      if (a.bezahltVonKind === "member")
        expect(memberIds.has(a.bezahltVonMemberId!)).toBe(true);
      else expect(a.externName).not.toBeNull();
    }
  });
});

it("starts business IDs where the caller says", () => {
  const v = largeVerein({
    members: 1,
    auslagen: 1,
    feed: 0,
    invoices: 0,
    files: 0,
    firstSeq: 1100,
  });
  expect(v.auslagen[0]!.businessId).toMatch(/^AUS-\d{4}-1100$/);
});

describe("createRng", () => {
  it("repeats for a seed and makes UUID-shaped ids", () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a.next(), a.int(1, 6), a.uuid()]).toEqual([
      b.next(),
      b.int(1, 6),
      b.uuid(),
    ]);
    expect(createRng(1).uuid()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});

describe("largeVerein tells the truth its stories print", () => {
  it("a Spende never carries „Beleg fehlt“: it has no Beleg-Status", () => {
    const spenden = verein.feed.filter((f) => f.kind === "spende");
    expect(spenden.length).toBeGreaterThan(0);
    expect(spenden.some((f) => f.belegFehlt)).toBe(false);
    // The flag still exists where it applies.
    expect(verein.feed.some((f) => f.kind !== "spende" && f.belegFehlt)).toBe(
      true,
    );
  });

  it("an Auslage's Kategorie follows its Bezeichnung", () => {
    const byTitle = new Map<string, Set<string>>();
    for (const a of verein.auslagen) {
      const s = byTitle.get(a.bezeichnung) ?? new Set<string>();
      s.add(a.kategorie);
      byTitle.set(a.bezeichnung, s);
    }
    for (const [title, kats] of byTitle)
      expect([title, [...kats]]).toEqual([title, [...kats].slice(0, 1)]);
    const bewirtung = verein.auslagen
      .filter((a) => a.kategorie === "Bewirtung")
      .map((a) => a.bezeichnung);
    expect(
      bewirtung.some((t) => /Gaffer|Müllsäcke|Hüpfburg|Kopien/.test(t)),
    ).toBe(false);
  });

  it("a feed Ausgabe books into its title's Kategorie, an Einnahme's title is its Kategorie", () => {
    const ausgabeKats = new Map<string, Set<string>>();
    for (const f of verein.feed) {
      if (f.kind === "einnahme") expect(f.kategorie).toBe(f.bezeichnung);
      if (f.kind !== "ausgabe") continue;
      const s = ausgabeKats.get(f.bezeichnung) ?? new Set<string>();
      s.add(f.kategorie);
      ausgabeKats.set(f.bezeichnung, s);
    }
    for (const kats of ausgabeKats.values()) expect(kats.size).toBe(1);
  });
});

describe("largeVerein keeps to its today and its Verein", () => {
  const today = LARGE_VEREIN_TODAY;
  const scope = String(LARGE_VEREIN_YEAR);

  it("dates nothing of the scope year after today", () => {
    const dates = [
      ...verein.members.flatMap((m) => [m.eintrittsDatum, m.austrittsDatum]),
      ...verein.auslagen.flatMap((a) => [
        a.rechnungsdatum,
        a.submittedAt.slice(0, 10),
      ]),
      ...verein.feed.map((f) => f.datum),
      ...verein.invoices.map((i) => i.rechnungsdatum),
      ...verein.files.map((f) => f.uploadedAt.slice(0, 10)),
    ].filter((d): d is string => !!d && d.startsWith(scope));
    expect(dates.length).toBeGreaterThan(1000);
    expect(dates.filter((d) => d > today)).toEqual([]);
    // The clamp maps, it does not pile up: October still has rows, and
    // the spread reaches today's month.
    expect(dates.some((d) => d.slice(0, 7) === today.slice(0, 7))).toBe(true);
  });

  it("submits nothing after today on Berlin's calendar either", () => {
    const berlin = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Europe/Berlin",
    });
    const days = [
      ...verein.auslagen.map((a) => a.submittedAt),
      ...verein.files.map((f) => f.uploadedAt),
    ].map((t) => berlin.format(new Date(t)));
    expect(days.filter((d) => d > today)).toEqual([]);
    // And each is the day it was drawn for (no midnight roll in Berlin).
    for (const a of verein.auslagen)
      expect(berlin.format(new Date(a.submittedAt))).toBe(a.rechnungsdatum);
  });

  it("leaves the years before the scope year whole", () => {
    const december = verein.auslagen.filter((a) =>
      a.rechnungsdatum.startsWith(`${LARGE_VEREIN_YEAR - 1}-12`),
    );
    expect(december.length).toBeGreaterThan(0);
  });

  it("has the board a Verein has: seven Vorstand, one Kassenwart:in, one Schriftführer:in", () => {
    const count = (role: string) =>
      verein.members.filter((m) => m.role === role).length;
    expect(count("vorstand")).toBe(7);
    expect(count("kassenwart")).toBe(1);
    expect(count("schriftfuehrer")).toBe(1);
    // Nobody on the board has left the Verein.
    expect(
      verein.members.some(
        (m) =>
          ["vorstand", "kassenwart", "schriftfuehrer"].includes(m.role) &&
          m.austrittsDatum !== null,
      ),
    ).toBe(false);
  });

  it("an Auslage's Projekt follows its Bezeichnung", () => {
    const byTitle = new Map<string, Set<string | null>>();
    for (const a of verein.auslagen) {
      const s = byTitle.get(a.bezeichnung) ?? new Set<string | null>();
      s.add(a.projekt);
      byTitle.set(a.bezeichnung, s);
    }
    for (const projekte of byTitle.values()) expect(projekte.size).toBe(1);
    const kinder = verein.auslagen
      .filter((a) => a.projekt === "Kinderferienprogramm")
      .map((a) => a.bezeichnung);
    expect(kinder.length).toBeGreaterThan(0);
    expect(kinder.every((t) => t.includes("Kinderferienprogramm"))).toBe(true);
  });

  it("books into every Ausgabe-Kategorie, so the inbox holds more than seven", () => {
    const kats = new Set(verein.auslagen.map((a) => a.kategorie));
    expect(kats.size).toBeGreaterThanOrEqual(8);
    expect(kats.has("Bankgebühren")).toBe(true);
  });
});

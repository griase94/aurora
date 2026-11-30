/**
 * Kit-side list defs over the large-Verein fixture: what the Handbuch, the
 * specimen pages and the component tests filter. They mirror the presets the
 * reference app ships, but they are fixtures: invented
 * data, no route, no server. Each comes with the row getter its index needs.
 */

import { joinFacts } from "../../../../../../../packages/svelte/src/lib/components/ui/list-query/labels.js";
import type { FieldGetter } from "../../../../../../../packages/svelte/src/lib/engines/query/matcher.js";
import type {
  FacetOption,
  ListQueryDef,
} from "../../../../../../../packages/svelte/src/lib/engines/query/types.js";
import {
  largeVerein,
  LARGE_VEREIN_YEAR,
  type LqAuslage,
  type LqFeedRow,
  type LqMember,
} from "./large-verein.js";

const Y = LARGE_VEREIN_YEAR;

export const ROLE_OPTIONS: FacetOption[] = [
  { value: "mitglied", label: "Ordentliches Mitglied" },
  { value: "fördermitglied", label: "Fördermitglied" },
  { value: "vorstand", label: "Vorstand" },
  { value: "kassenwart", label: "Kassenwart:in" },
  { value: "schriftfuehrer", label: "Schriftführer:in" },
  { value: "helfer", label: "Helfer:in" },
];

/** Mitglieder: a client index of the whole roster (the shape of the reference app's member preset). */
export const KIT_MEMBERS_DEF: ListQueryDef = {
  key: "kit-mitglieder",
  mode: "client",
  search: {
    fields: [
      { key: "name", label: "Name", kind: "text", hint: { rank: 10 } },
      { key: "email", label: "E-Mail", kind: "text" },
      { key: "telefon", label: "Telefon", kind: "text" },
    ],
  },
  facets: [
    {
      kind: "enum",
      key: "beitrag",
      label: `Beitrag ${Y}`,
      quick: true,
      multiple: false,
      options: [
        { value: "offen", label: "Offen" },
        { value: "ueberfaellig", label: "Überfällig" },
        { value: "bezahlt", label: "Bezahlt" },
        { value: "befreit", label: "Befreit" },
      ],
    },
    { kind: "enum", key: "role", label: "Mitgliedsart", options: ROLE_OPTIONS },
    {
      kind: "enum",
      key: "status",
      label: "Status",
      options: [
        { value: "aktiv", label: "Aktiv" },
        { value: "ausgetreten", label: "Ausgetreten" },
      ],
    },
    {
      kind: "date-range",
      key: "eintritt",
      label: "Eintritt",
      presets: ["year"],
    },
    { kind: "flag", key: "ohneEmail", label: "E-Mail fehlt" },
  ],
  primary: ["role", "status", "eintritt"],
  sort: [
    {
      key: "name",
      label: "Name",
      effect: { asc: "Name A–Z", desc: "Name Z–A" },
    },
    {
      key: "eintritt",
      label: "Eintritt",
      dir: "desc",
      effect: { desc: "Zuletzt eingetreten", asc: "Am längsten dabei" },
    },
    {
      key: "offenCents",
      label: "Offener Betrag",
      dir: "desc",
      effect: { desc: "Am meisten offen", asc: "Am wenigsten offen" },
    },
  ],
  defaultSort: { key: "name", dir: "asc" },
  // Views are saved questions across facets. The Beitrag status is the
  // quick row's one axis, so no view restates it under another name.
  views: [
    {
      id: "neu",
      label: "Neu dieses Jahr",
      params: `eintrittVon=${Y}-01-01&eintrittBis=${Y}-12-31`,
    },
    { id: "ohne-email", label: "Ohne E-Mail", params: "ohneEmail=true" },
    { id: "ausgetreten", label: "Ausgetreten", params: "status=ausgetreten" },
  ],
  pageSize: 100,
  sum: { field: "offenCents", label: "offen" },
  noun: { one: "Mitglied", many: "Mitglieder" },
};

export const memberGet: FieldGetter<LqMember> = (row, key) => {
  switch (key) {
    case "eintritt":
      return row.eintrittsDatum;
    case "ohneEmail":
      return row.email === null;
    default:
      return (row as unknown as Record<string, unknown>)[key];
  }
};

/** Inbox / Auslagen review: a server list in the app, a client demo here. */
export const KIT_INBOX_DEF: ListQueryDef = {
  key: "kit-inbox",
  mode: "server",
  search: {
    fields: [
      { key: "businessId", label: "AUS-Nr", kind: "id" },
      {
        key: "bezahltVonDisplay",
        label: "Bezahlt von",
        kind: "text",
        hint: { label: "Person", rank: 10 },
      },
      { key: "bezeichnung", label: "Bezeichnung", kind: "text" },
      { key: "wofuer", label: "Wofür", kind: "text" },
      { key: "betragCents", label: "Betrag", kind: "money" },
      {
        key: "submittedAt",
        label: "Eingereicht",
        kind: "date",
        hint: { label: "Datum" },
      },
    ],
  },
  facets: [
    {
      kind: "enum",
      key: "status",
      label: "Status",
      quick: true,
      options: [
        { value: "offen", label: "Offen" },
        { value: "geprueft", label: "Geprüft" },
        { value: "abgelehnt", label: "Abgelehnt" },
      ],
    },
    { kind: "entity", key: "mitglied", label: "Mitglied", source: "client" },
    { kind: "date-range", key: "eingereicht", label: "Eingereicht" },
    { kind: "money-range", key: "betrag", label: "Betrag" },
    { kind: "enum", key: "kategorie", label: "Kategorie", options: "runtime" },
    { kind: "enum", key: "projekt", label: "Projekt", options: "runtime" },
    { kind: "date-range", key: "rechnungsdatum", label: "Rechnungsdatum" },
    { kind: "flag", key: "belegFehlt", label: "Beleg fehlt" },
  ],
  primary: ["mitglied", "eingereicht", "betrag", "kategorie"],
  sort: [
    {
      key: "submittedAt",
      label: "Eingereicht",
      dir: "desc",
      effect: { desc: "Neueste zuerst", asc: "Älteste zuerst" },
    },
    {
      key: "betragCents",
      label: "Betrag",
      dir: "desc",
      effect: {
        desc: "Höchster Betrag zuerst",
        asc: "Kleinster Betrag zuerst",
      },
    },
    {
      key: "bezahltVonDisplay",
      label: "Mitglied",
      effect: { asc: "Mitglied A–Z", desc: "Mitglied Z–A" },
    },
  ],
  defaultSort: { key: "submittedAt", dir: "desc" },
  // The status chips (Offen · Geprüft · Abgelehnt, the inbox's own words)
  // are the one status axis. A view is a saved question that may set them,
  // and then the chips show it: there is no second status vocabulary.
  views: [
    { id: "ohne-beleg", label: "Ohne Beleg", params: "belegFehlt=true" },
    { id: "bewirtung", label: "Bewirtung", params: "kategorie=Bewirtung" },
    {
      id: "gepruefte-ohne-beleg",
      label: "Geprüft, aber ohne Beleg",
      params: "status=geprueft&belegFehlt=true",
    },
  ],
  pageSize: 50,
  // Rejected Auslagen count in no sum (app#458): the field is null for them.
  sum: { field: "zuErstattenCents", label: "zu erstatten" },
  scope: { key: "year" },
  noun: { one: "Auslage", many: "Auslagen" },
};

export const auslageGet: FieldGetter<LqAuslage> = (row, key) => {
  switch (key) {
    case "mitglied":
      return row.bezahltVonMemberId;
    case "eingereicht":
      return row.submittedAt;
    case "betrag":
      return row.betragCents;
    case "zuErstattenCents":
      return row.status === "abgelehnt" ? null : row.betragCents;
    default:
      return (row as unknown as Record<string, unknown>)[key];
  }
};

/** Transaktionen: the mixed feed, summed as plus and minus apart. */
export const KIT_FEED_DEF: ListQueryDef = {
  key: "kit-feed",
  mode: "server",
  search: {
    fields: [
      { key: "bezeichnung", label: "Bezeichnung", kind: "text" },
      { key: "payer", label: "Person", kind: "text", hint: { rank: 10 } },
      { key: "businessId", label: "Beleg-Nr.", kind: "id" },
      { key: "betragCents", label: "Betrag", kind: "money" },
      { key: "datum", label: "Datum", kind: "date" },
    ],
  },
  facets: [
    {
      kind: "enum",
      key: "kind",
      label: "Typ",
      quick: true,
      multiple: false,
      options: [
        { value: "ausgabe", label: "Ausgaben" },
        { value: "einnahme", label: "Einnahmen" },
        { value: "spende", label: "Spenden" },
      ],
    },
    { kind: "enum", key: "kategorie", label: "Kategorie", options: "runtime" },
    {
      kind: "enum",
      key: "sphere",
      label: "Sphäre",
      options: [
        { value: "ideeller", label: "Ideeller Bereich" },
        { value: "vermoegen", label: "Vermögensverwaltung" },
        { value: "zweckbetrieb", label: "Zweckbetrieb" },
        { value: "wirtschaftlich", label: "Wirtschaftlicher Geschäftsbetrieb" },
      ],
    },
    { kind: "date-range", key: "datum", label: "Zeitraum" },
    { kind: "money-range", key: "betrag", label: "Betrag" },
    { kind: "flag", key: "belegFehlt", label: "Beleg fehlt" },
  ],
  primary: ["kategorie", "sphere", "datum", "betrag"],
  sort: [
    {
      key: "datum",
      label: "Datum",
      dir: "desc",
      effect: { desc: "Neueste zuerst", asc: "Älteste zuerst" },
    },
    {
      key: "betragCents",
      label: "Betrag",
      dir: "desc",
      effect: {
        desc: "Höchster Betrag zuerst",
        asc: "Kleinster Betrag zuerst",
      },
    },
  ],
  defaultSort: { key: "datum", dir: "desc" },
  views: [
    { id: "ohne-beleg", label: "Ohne Beleg", params: "belegFehlt=true" },
    { id: "spenden", label: "Spenden", params: "kind=spende" },
  ],
  pageSize: 50,
  sum: { split: "kind", field: "betragCents", plus: ["einnahme", "spende"] },
  scope: { key: "year" },
  noun: { one: "Buchung", many: "Buchungen" },
};

export const feedGet: FieldGetter<LqFeedRow> = (row, key) => {
  if (key === "betrag") return row.betragCents;
  return (row as unknown as Record<string, unknown>)[key];
};

/** The runtime options of a column: every distinct value, sorted, as its own label. */
export function distinctOptions<T>(
  rows: readonly T[],
  pick: (row: T) => string | null,
): FacetOption[] {
  const seen = new Set<string>();
  for (const r of rows) {
    const v = pick(r);
    if (v) seen.add(v);
  }
  return [...seen]
    .sort((a, b) => a.localeCompare(b, "de"))
    .map((v) => ({ value: v, label: v }));
}

let cached: ReturnType<typeof buildKitVerein> | null = null;

/** How many rows hold each value: a specimen's counts, never typed in by hand. */
export function countBy<T>(
  rows: readonly T[],
  pick: (row: T) => string | null,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) {
    const v = pick(r);
    if (v) out[v] = (out[v] ?? 0) + 1;
  }
  return out;
}

function buildKitVerein() {
  const verein = largeVerein();
  // The second line tells namesakes apart (two „Anna Mueller“ live in
  // this Verein): the Eintritt year (the Austritt year once someone left),
  // then the e-mail or that there is none.
  const memberOptions: FacetOption[] = verein.members
    .map((m) => ({
      value: m.id,
      label: m.name,
      // Short fact first: the line truncates at its end, so the year stays
      // whole and a long e-mail ends in an ellipsis on a phone.
      detail: joinFacts([
        m.status === "ausgetreten" && m.austrittsDatum
          ? `ausgetreten ${m.austrittsDatum.slice(0, 4)}`
          : `seit ${m.eintrittsDatum.slice(0, 4)}`,
        m.email ?? "keine E-Mail",
      ]),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "de"));
  return {
    verein,
    /** Runtime and entity options per def, ready for `options={…}`. */
    inboxOptions: {
      mitglied: memberOptions,
      kategorie: distinctOptions(verein.auslagen, (a) => a.kategorie),
      projekt: distinctOptions(verein.auslagen, (a) => a.projekt),
    },
    feedOptions: {
      kategorie: distinctOptions(verein.feed, (f) => f.kategorie),
    },
    /**
     * Facet counts as the lists print them (the Auslagen in the Buchungsjahr,
     * every member), for specimens that show a body without a list: counts
     * typed by hand drifted from the fixture.
     */
    counts: {
      kategorie: countBy(
        verein.auslagen.filter((a) => a.submittedAt.startsWith(String(Y))),
        (a) => a.kategorie,
      ),
      role: countBy(verein.members, (m) => m.role),
      /** Mitgliedsart under „Beitrag: überfällig“: the board's zeros are real. */
      roleUeberfaellig: countBy(
        verein.members.filter((m) => m.beitrag === "ueberfaellig"),
        (m) => m.role,
      ),
      beitrag: countBy(verein.members, (m) => m.beitrag),
      belegFehlt: countBy(
        verein.auslagen.filter((a) => a.submittedAt.startsWith(String(Y))),
        (a) => (a.belegFehlt ? "true" : null),
      ),
      sphere: countBy(
        verein.feed.filter((f) => f.datum.startsWith(String(Y))),
        (f) => f.sphere,
      ),
    },
    /** A few members picked „recently“ (the EntityFacet's first offer). */
    recentMembers: verein.auslagen
      .slice(0, 4)
      .flatMap((a) => (a.bezahltVonMemberId ? [a.bezahltVonMemberId] : [])),
  };
}

/** The large Verein, generated once per page (2,000 members, 1,500 Auslagen, 5,000 feed rows). */
export function kitVerein() {
  cached ??= buildKitVerein();
  return cached;
}

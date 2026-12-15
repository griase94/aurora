/**
 * The shared match table: one corpus, one list of queries, the expected row
 * ids. `match-table.test.ts` runs it against the TS matcher (fast lane) and
 * `tests/integration/list-query-sql.test.ts` runs the very same cases against
 * `buildWhere` in Postgres (DB lane), so the client and the server cannot
 * drift apart. A case that only one side passes is a bug in that side.
 *
 * The corpus is small and hand-made so every expectation can be checked by
 * eye; the large fixture proves scale separately. Ids are fixed UUIDs, so the
 * DB lane can insert these rows and scope its queries to them.
 */

import type { ListQueryContext, ListQueryDef } from "@aurora/svelte/query";

const MEMBER_ID = (n: number) =>
  `11111111-0000-4000-8000-${String(n).padStart(12, "0")}`;
const AUSLAGE_ID = (n: number) =>
  `22222222-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const M = {
  annaMueller: MEMBER_ID(1),
  hansMueller: MEMBER_ID(2),
  peterMuller: MEMBER_ID(3),
  manuelWeiss: MEMBER_ID(4),
  manelGross: MEMBER_ID(5),
  sophieStrasser: MEMBER_ID(6),
  joergBoehm: MEMBER_ID(7),
  maximiliane: MEMBER_ID(8),
  zoeAngstrom: MEMBER_ID(9),
  leylaOeztuerk: MEMBER_ID(10),
  michaelHuber: MEMBER_ID(11),
  kathrinWimmer: MEMBER_ID(12),
} as const;

export interface CorpusMember {
  id: string;
  vorname: string;
  nachname: string;
  email: string | null;
  telefon: string | null;
  role: "mitglied" | "vorstand" | "kassenwart" | "fördermitglied" | "helfer";
  eintrittsDatum: string;
  austrittsDatum: string | null;
  /** Derived from `austrittsDatum`, as the SQL column map derives it. */
  status: "aktiv" | "ausgetreten";
}

const member = (
  id: string,
  vorname: string,
  nachname: string,
  email: string | null,
  telefon: string | null,
  role: CorpusMember["role"],
  eintrittsDatum: string,
  austrittsDatum: string | null = null,
): CorpusMember => ({
  id,
  vorname,
  nachname,
  email,
  telefon,
  role,
  eintrittsDatum,
  austrittsDatum,
  status: austrittsDatum ? "ausgetreten" : "aktiv",
});

export const CORPUS_MEMBERS: CorpusMember[] = [
  member(
    M.annaMueller,
    "Anna",
    "Müller",
    "anna.mueller@example.org",
    "089 99998 101",
    "kassenwart",
    "2015-03-01",
  ),
  member(
    M.hansMueller,
    "Hans",
    "Mueller",
    "hans.mueller@example.org",
    null,
    "mitglied",
    "2019-06-15",
  ),
  member(
    M.peterMuller,
    "Peter",
    "Muller",
    null,
    "030 23125 202",
    "mitglied",
    "2021-01-10",
    "2025-12-31",
  ),
  member(
    M.manuelWeiss,
    "Manuel",
    "Weiß",
    "manuel.weiss@example.com",
    null,
    "vorstand",
    "2010-05-01",
  ),
  member(
    M.manelGross,
    "Manel",
    "Groß",
    "manel@example.com",
    null,
    "helfer",
    "2024-09-01",
  ),
  member(
    M.sophieStrasser,
    "Sophie",
    "Straßer",
    "sophie.s@example.com",
    null,
    "mitglied",
    "2026-02-01",
  ),
  member(
    M.joergBoehm,
    "Jörg",
    "Böhm",
    "joerg.boehm@example.com",
    null,
    "fördermitglied",
    "2003-04-01",
  ),
  member(
    M.maximiliane,
    "Maximiliane",
    "von Hohenzollern-Sigmaringen",
    "max.vhs@example.com",
    null,
    "mitglied",
    "2018-11-11",
  ),
  member(
    M.zoeAngstrom,
    "Zoë",
    "Ångström",
    null,
    null,
    "mitglied",
    "2022-08-08",
    "2026-06-30",
  ),
  member(
    M.leylaOeztuerk,
    "Leyla",
    "Öztürk",
    "leyla.oeztuerk@example.net",
    "040 66969 303",
    "mitglied",
    "2020-01-01",
  ),
  member(
    M.michaelHuber,
    "Michael",
    "Huber",
    "m.huber@example.com",
    null,
    "mitglied",
    "2012-12-12",
  ),
  member(
    M.kathrinWimmer,
    "Kathrin",
    "Wimmer-Grasegger",
    "kathrin@example.com",
    null,
    "fördermitglied",
    "2026-07-01",
  ),
];

export const MEMBER_DEF: ListQueryDef = {
  key: "match-mitglieder",
  mode: "server",
  search: {
    // The same order as members.search_text: vorname, nachname, email, telefon.
    fields: [
      { key: "vorname", label: "Name", kind: "text" },
      { key: "nachname", label: "Name", kind: "text" },
      { key: "email", label: "E-Mail", kind: "text" },
      { key: "telefon", label: "Telefon", kind: "text" },
    ],
    minChars: 1,
  },
  facets: [
    {
      kind: "enum",
      key: "rolle",
      label: "Mitgliedsart",
      options: [
        { value: "mitglied", label: "Mitglied" },
        { value: "vorstand", label: "Vorstand" },
        { value: "kassenwart", label: "Kassenwart" },
        { value: "fördermitglied", label: "Fördermitglied" },
        { value: "helfer", label: "Helfer" },
      ],
    },
    {
      kind: "enum",
      key: "status",
      label: "Status",
      options: [
        { value: "aktiv", label: "Aktiv" },
        { value: "ausgetreten", label: "Ausgetreten" },
      ],
      multiple: false,
    },
    { kind: "date-range", key: "eintritt", label: "Eintritt" },
    { kind: "flag", key: "emailFehlt", label: "E-Mail fehlt" },
  ],
  noun: { one: "Mitglied", many: "Mitglieder" },
};

/** Member rows as the TS matcher reads them (facet keys resolved). */
export function memberRow(m: CorpusMember) {
  return {
    ...m,
    rolle: m.role,
    eintritt: m.eintrittsDatum,
    emailFehlt: m.email === null,
  };
}

export const A = {
  aus14: AUSLAGE_ID(1),
  aus140: AUSLAGE_ID(2),
  aus14of2025: AUSLAGE_ID(3),
  rabatt: AUSLAGE_ID(4),
  kabelbinder: AUSLAGE_ID(5),
  silvester: AUSLAGE_ID(6),
  aus1014: AUSLAGE_ID(7),
} as const;

export interface CorpusAuslage {
  id: string;
  businessId: string;
  bezahltVonKind: "member" | "extern";
  bezahltVonMemberId: string | null;
  externName: string | null;
  bezahltVonDisplay: string;
  bezeichnung: string;
  wofuer: string | null;
  betragCents: number;
  rechnungsdatum: string;
  /** UTC timestamp; the list reads its Europe/Berlin day. */
  submittedAt: string;
  status: "offen" | "geprueft" | "abgelehnt";
  /** True: the row carries a Beleg file (the DB lane inserts one). */
  hasBeleg: boolean;
}

export const CORPUS_AUSLAGEN: CorpusAuslage[] = [
  {
    id: A.aus14,
    businessId: "AUS-2026-014",
    bezahltVonKind: "member",
    bezahltVonMemberId: M.annaMueller,
    externName: null,
    bezahltVonDisplay: "Anna Müller",
    bezeichnung: "Kaffee fürs Sommerfest",
    wofuer: "Sommerfest",
    betragCents: 1250,
    rechnungsdatum: "2026-10-31",
    submittedAt: "2026-10-31T09:00:00.000Z",
    status: "offen",
    hasBeleg: true,
  },
  {
    id: A.aus140,
    businessId: "AUS-2026-140",
    bezahltVonKind: "member",
    bezahltVonMemberId: M.hansMueller,
    externName: null,
    bezahltVonDisplay: "Hans Mueller",
    bezeichnung: "Druckerpatronen",
    wofuer: null,
    betragCents: 1200,
    rechnungsdatum: "2026-10-14",
    submittedAt: "2026-10-15T07:30:00.000Z",
    status: "geprueft",
    hasBeleg: true,
  },
  {
    id: A.aus14of2025,
    businessId: "AUS-2025-014",
    bezahltVonKind: "extern",
    bezahltVonMemberId: null,
    externName: "Bäckerei Schmalzl",
    bezahltVonDisplay: "Bäckerei Schmalzl",
    bezeichnung: "Brezn für den Frühschoppen",
    wofuer: "Frühschoppen",
    betragCents: 3480,
    rechnungsdatum: "2025-10-31",
    submittedAt: "2025-11-02T10:00:00.000Z",
    status: "abgelehnt",
    hasBeleg: false,
  },
  {
    id: A.rabatt,
    businessId: "AUS-2026-001",
    bezahltVonKind: "member",
    bezahltVonMemberId: M.peterMuller,
    externName: null,
    bezahltVonDisplay: "Peter Muller",
    bezeichnung: "Rabatt 100% auf Getränke",
    wofuer: null,
    betragCents: 99,
    rechnungsdatum: "2026-03-01",
    submittedAt: "2026-03-02T08:00:00.000Z",
    status: "offen",
    hasBeleg: false,
  },
  {
    id: A.kabelbinder,
    businessId: "AUS-2026-002",
    bezahltVonKind: "extern",
    bezahltVonMemberId: null,
    externName: "Getränke Huber GmbH",
    bezahltVonDisplay: "Getränke Huber GmbH",
    bezeichnung: "Kabel_binder und Gaffer-Tape",
    wofuer: "Straßenfest",
    betragCents: 125000,
    rechnungsdatum: "2026-01-15",
    submittedAt: "2026-01-16T12:00:00.000Z",
    status: "geprueft",
    hasBeleg: false,
  },
  {
    id: A.silvester,
    businessId: "AUS-2026-003",
    bezahltVonKind: "member",
    bezahltVonMemberId: M.leylaOeztuerk,
    externName: null,
    bezahltVonDisplay: "Leyla Öztürk",
    bezeichnung: "Blumen für die Jubilarin",
    wofuer: "Jubiläum",
    betragCents: 1205,
    rechnungsdatum: "2026-12-31",
    // 23:30 UTC on 31.12. is 00:30 on 1.1. in Munich.
    submittedAt: "2026-12-31T23:30:00.000Z",
    status: "offen",
    hasBeleg: true,
  },
  {
    id: A.aus1014,
    businessId: "AUS-2026-1014",
    bezahltVonKind: "member",
    bezahltVonMemberId: M.zoeAngstrom,
    externName: null,
    bezahltVonDisplay: "Zoë Ångström",
    bezeichnung: "Notenständer",
    wofuer: "Probenwochenende",
    betragCents: 4500,
    rechnungsdatum: "2026-10-01",
    submittedAt: "2026-10-01T15:00:00.000Z",
    status: "offen",
    hasBeleg: true,
  },
];

export const AUSLAGEN_DEF: ListQueryDef = {
  key: "match-inbox",
  mode: "server",
  search: {
    // Text fields in auslagen_submissions.search_text order.
    fields: [
      { key: "bezahltVonDisplay", label: "Bezahlt von", kind: "text" },
      { key: "bezeichnung", label: "Bezeichnung", kind: "text" },
      { key: "wofuer", label: "Wofür", kind: "text" },
      { key: "businessId", label: "AUS-Nr", kind: "id" },
      { key: "betragCents", label: "Betrag", kind: "money" },
      { key: "rechnungsdatum", label: "Rechnungsdatum", kind: "date" },
      { key: "submittedAt", label: "Eingereicht", kind: "date" },
    ],
    minChars: 1,
  },
  facets: [
    {
      kind: "enum",
      key: "status",
      label: "Status",
      options: [
        { value: "offen", label: "Offen" },
        { value: "geprueft", label: "Geprüft" },
        { value: "abgelehnt", label: "Abgelehnt" },
      ],
      quick: true,
    },
    {
      kind: "entity",
      key: "mitglied",
      label: "Mitglied",
      source: "client",
      multiple: true,
    },
    { kind: "money-range", key: "betrag", label: "Betrag" },
    { kind: "date-range", key: "eingereicht", label: "Eingereicht" },
    { kind: "flag", key: "belegFehlt", label: "Beleg fehlt" },
  ],
  sum: { field: "betragCents" },
  noun: { one: "Auslage", many: "Auslagen" },
};

export function auslageRow(a: CorpusAuslage) {
  return {
    ...a,
    mitglied: a.bezahltVonMemberId,
    betrag: a.betragCents,
    eingereicht: a.submittedAt,
    belegFehlt: !a.hasBeleg,
  };
}

export interface MatchCase {
  list: "members" | "auslagen";
  /** The URL query string, in the list-query grammar. */
  url: string;
  ctx?: ListQueryContext;
  expect: string[];
  why: string;
}

const ALL_AUSLAGEN = Object.values(A);

export const MATCH_CASES: MatchCase[] = [
  // --- Members: the fold ---
  {
    list: "members",
    url: "q=Mueller",
    expect: [M.annaMueller, M.hansMueller, M.peterMuller],
    why: "Müller, Mueller and Muller fold alike",
  },
  {
    list: "members",
    url: "q=Müller",
    expect: [M.annaMueller, M.hansMueller, M.peterMuller],
    why: "the query folds too",
  },
  {
    list: "members",
    url: "q=muller+anna",
    expect: [M.annaMueller],
    why: "tokens AND across fields",
  },
  {
    list: "members",
    url: "q=Manul",
    expect: [M.manuelWeiss],
    why: "pinned over-match: Manuel folds to manul",
  },
  {
    list: "members",
    url: "q=Manel",
    expect: [M.manelGross],
    why: "Manel is not Manuel",
  },
  { list: "members", url: "q=Weiss", expect: [M.manuelWeiss], why: "ß and ss" },
  {
    list: "members",
    url: "q=Strasser",
    expect: [M.sophieStrasser],
    why: "Straßer",
  },
  {
    list: "members",
    url: "q=GROSS",
    expect: [M.manelGross],
    why: "case and ß",
  },
  {
    list: "members",
    url: "q=hohenzollern-sig",
    expect: [M.maximiliane],
    why: "long double names, inner hyphen",
  },
  { list: "members", url: "q=angstrom", expect: [M.zoeAngstrom], why: "Å" },
  {
    list: "members",
    url: "q=Zoe",
    expect: [M.maximiliane, M.zoeAngstrom],
    why: "Zoë folds to zo, which Hohenzollern contains",
  },
  {
    list: "members",
    url: "q=Oeztuerk",
    expect: [M.leylaOeztuerk],
    why: "Ö and ü as digraphs",
  },
  {
    list: "members",
    url: "q=Öztürk",
    expect: [M.leylaOeztuerk],
    why: "Ö and ü",
  },
  {
    list: "members",
    url: "q=99998",
    expect: [M.annaMueller],
    why: "a phone fragment",
  },
  { list: "members", url: "q=jorg", expect: [M.joergBoehm], why: "Jörg" },
  {
    list: "members",
    url: "q=example.net",
    expect: [M.leylaOeztuerk],
    why: "mail domain",
  },
  {
    list: "members",
    url: "q=anna%25",
    expect: [],
    why: "% is literal, not a wildcard (as one, anna% would find Anna)",
  },
  {
    list: "members",
    url: "q=m_ller",
    expect: [],
    why: "_ is literal, not a wildcard (as one, m_ller would find Muller)",
  },
  {
    list: "members",
    url: "q=Michal",
    expect: [M.michaelHuber],
    why: "pinned over-match: Michael folds to michal",
  },
  // --- Members: facets ---
  {
    list: "members",
    url: "rolle=vorstand,kassenwart",
    expect: [M.annaMueller, M.manuelWeiss],
    why: "OR within a facet",
  },
  {
    list: "members",
    url: "status=ausgetreten",
    expect: [M.peterMuller, M.zoeAngstrom],
    why: "derived status",
  },
  {
    list: "members",
    url: "status=aktiv&q=muller",
    expect: [M.annaMueller, M.hansMueller],
    why: "AND between search and facet",
  },
  {
    list: "members",
    url: "emailFehlt=true",
    expect: [M.peterMuller, M.zoeAngstrom],
    why: "a flag",
  },
  {
    list: "members",
    url: "eintrittFrom=2026-01-01&eintrittTo=2026-12-31",
    expect: [M.sophieStrasser, M.kathrinWimmer],
    why: "a date range",
  },
  {
    list: "members",
    url: "rolle=fördermitglied&eintrittFrom=2026-01-01",
    expect: [M.kathrinWimmer],
    why: "facets AND",
  },
  {
    list: "members",
    url: "rolle=vorstand&q=Huber",
    expect: [],
    why: "zero hits",
  },

  // --- Auslagen: IDs ---
  {
    list: "auslagen",
    url: "q=AUS-14",
    expect: [A.aus14, A.aus14of2025],
    why: "prefix plus number, any year, zero padding ignored",
  },
  {
    list: "auslagen",
    url: "q=14",
    expect: [A.aus14, A.aus14of2025],
    why: "the bare number; not 140, not 1014",
  },
  {
    list: "auslagen",
    url: "q=aus14",
    expect: [A.aus14, A.aus14of2025],
    why: "no dash, lower case",
  },
  {
    list: "auslagen",
    url: "q=2026-14",
    expect: [A.aus14],
    why: "year and number",
  },
  {
    list: "auslagen",
    url: "q=AUS-2026-014",
    expect: [A.aus14],
    why: "the full ID",
  },
  {
    list: "auslagen",
    url: "q=1014",
    expect: [A.aus1014],
    why: "a four-digit number",
  },
  {
    list: "auslagen",
    url: "q=2025",
    expect: [A.aus14of2025],
    why: "a year: the ID's or a date's",
  },
  // --- Auslagen: money ---
  {
    list: "auslagen",
    url: "q=12,50",
    expect: [A.aus14],
    why: "German decimal",
  },
  { list: "auslagen", url: "q=12.50", expect: [A.aus14], why: "decimal point" },
  { list: "auslagen", url: "q=12,5", expect: [A.aus14], why: "one decimal" },
  {
    list: "auslagen",
    url: "q=12",
    expect: [A.aus140],
    why: "whole euros exactly: 1200, not 1205 or 1250",
  },
  {
    list: "auslagen",
    url: "q=12+%E2%82%AC",
    expect: [A.aus140],
    why: "a lone € is not a token",
  },
  {
    list: "auslagen",
    url: "q=1.250,00",
    expect: [A.kabelbinder],
    why: "thousands",
  },
  {
    list: "auslagen",
    url: "q=1.250",
    expect: [A.kabelbinder],
    why: "thousands without cents",
  },
  {
    list: "auslagen",
    url: "q=%3E50",
    expect: ALL_AUSLAGEN,
    why: "a range is never a silent text match: it filters nothing",
  },
  // --- Auslagen: dates ---
  {
    list: "auslagen",
    url: "q=31.10.",
    expect: [A.aus14, A.aus14of2025],
    why: "day and month, any year without a scope",
  },
  {
    list: "auslagen",
    url: "q=31.10.",
    ctx: { scopeYear: 2026 },
    expect: [A.aus14],
    why: "the scope year fills in the year",
  },
  {
    list: "auslagen",
    url: "q=31.10.2025",
    expect: [A.aus14of2025],
    why: "a full date",
  },
  {
    list: "auslagen",
    url: "q=01.01.2027",
    expect: [A.silvester],
    why: "a timestamp is read as its Berlin day",
  },
  {
    list: "auslagen",
    url: "q=10/2026",
    expect: [A.aus14, A.aus140, A.aus1014],
    why: "a month",
  },
  {
    list: "auslagen",
    url: "q=Oktober",
    expect: [A.aus14, A.aus140, A.aus14of2025, A.aus1014],
    why: "a month name, any year",
  },
  {
    list: "auslagen",
    url: "q=okt.",
    ctx: { scopeYear: 2025 },
    expect: [A.aus14of2025],
    why: "an abbreviation in the scope year",
  },
  // --- Auslagen: text ---
  {
    list: "auslagen",
    url: "q=Mueller",
    expect: [A.aus14, A.aus140, A.rabatt],
    why: "the payer's name, folded",
  },
  {
    list: "auslagen",
    url: "q=anna+12,50",
    expect: [A.aus14],
    why: "person and amount",
  },
  {
    list: "auslagen",
    url: "q=anna+12",
    expect: [],
    why: "AND: Anna's Auslage is 12,50, not 12",
  },
  { list: "auslagen", url: "q=100%25", expect: [A.rabatt], why: "% literal" },
  {
    list: "auslagen",
    url: "q=kabel_b",
    expect: [A.kabelbinder],
    why: "_ literal",
  },
  {
    list: "auslagen",
    url: "q=_+-",
    expect: ALL_AUSLAGEN,
    why: "a token of symbols only is noise and filters nothing",
  },
  {
    list: "auslagen",
    url: "q=Fruehschoppen",
    expect: [A.aus14of2025],
    why: "ü as ue",
  },
  {
    list: "auslagen",
    url: "q=strassenfest",
    expect: [A.kabelbinder],
    why: "Wofür is searched",
  },
  {
    list: "auslagen",
    url: "q=%E2%80%9EKaffee%E2%80%9C",
    expect: [A.aus14],
    why: "quotes around a word are not the word",
  },
  // --- Auslagen: facets ---
  {
    list: "auslagen",
    url: "status=offen",
    expect: [A.aus14, A.rabatt, A.silvester, A.aus1014],
    why: "an enum facet",
  },
  {
    list: "auslagen",
    url: "status=geprueft,abgelehnt&q=2026",
    expect: [A.aus140, A.kabelbinder],
    why: "OR within, AND with search",
  },
  {
    list: "auslagen",
    url: `mitglied=${M.annaMueller},${M.leylaOeztuerk}`,
    expect: [A.aus14, A.silvester],
    why: "an entity facet",
  },
  {
    list: "auslagen",
    url: "betragMin=1200&betragMax=1250",
    expect: [A.aus14, A.aus140, A.silvester],
    why: "a money range in cents, inclusive",
  },
  {
    list: "auslagen",
    url: "betragMin=100000",
    expect: [A.kabelbinder],
    why: "a lower bound only",
  },
  {
    list: "auslagen",
    url: "eingereichtFrom=2027-01-01",
    expect: [A.silvester],
    why: "a date range on a timestamp's Berlin day",
  },
  {
    list: "auslagen",
    url: "belegFehlt=true",
    expect: [A.aus14of2025, A.rabatt, A.kabelbinder],
    why: "a flag",
  },
  {
    list: "auslagen",
    url: "belegFehlt=true&status=offen&q=Getr%C3%A4nke",
    expect: [A.rabatt],
    why: "everything together",
  },
];

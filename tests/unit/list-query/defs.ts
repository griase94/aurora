/**
 * A test def that exercises every facet kind and every codec feature; the
 * codec, controller and tier tests share it.
 */
import type { ListQueryDef } from "@aurora/svelte/query";

export const LEDGER_DEF: ListQueryDef = {
  key: "test-ledger",
  mode: "server",
  search: {
    fields: [
      { key: "bezeichnung", label: "Bezeichnung", kind: "text" },
      { key: "payer", label: "Bezahlt von", kind: "text" },
      { key: "businessId", label: "Nr.", kind: "id" },
      { key: "betragCents", label: "Betrag", kind: "money" },
      { key: "datum", label: "Datum", kind: "date" },
    ],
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
      legacyKeys: ["filter"],
    },
    { kind: "enum", key: "kategorie", label: "Kategorie", options: "runtime" },
    {
      kind: "enum",
      key: "art",
      label: "Art",
      options: [
        { value: "ausgabe", label: "Ausgabe" },
        { value: "einnahme", label: "Einnahme" },
      ],
      multiple: false,
    },
    { kind: "entity", key: "mitglied", label: "Mitglied", source: "client" },
    { kind: "money-range", key: "betrag", label: "Betrag" },
    { kind: "date-range", key: "datum", label: "Datum" },
    { kind: "flag", key: "belegFehlt", label: "Beleg fehlt" },
  ],
  primary: ["status", "kategorie", "datum"],
  sort: [
    { key: "datum", label: "Datum", dir: "desc" },
    { key: "betrag", label: "Betrag" },
  ],
  views: [
    { id: "zu-pruefen", label: "Zu prüfen", params: "status=offen" },
    {
      id: "ohne-beleg",
      label: "Ohne Beleg",
      params: "belegFehlt=true&sort=betrag&dir=desc",
    },
  ],
  pageSize: 50,
  noun: { one: "Buchung", many: "Buchungen" },
};

export const UUID_A = "3f0e7a52-1c2b-4d8e-9f10-2a3b4c5d6e7f";
export const UUID_B = "8b1c2d3e-4f50-4617-8a9b-0c1d2e3f4a5b";

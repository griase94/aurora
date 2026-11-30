// The index, grouped by job rather than by folder. The same
// English ids feed the Handbook rename, so they are never localised.
import type { Loc } from "./contract";

export type GroupId =
  | "actions"
  | "fields"
  | "choice"
  | "status"
  | "feedback"
  | "overlays"
  | "data"
  | "charts"
  | "frames"
  | "public";

export interface Group {
  id: GroupId;
  title: Loc;
  /** One line: what the components in this group are for. */
  job: Loc;
}

export const GROUPS: Group[] = [
  {
    id: "actions",
    title: { en: "Actions", de: "Aktionen" },
    job: {
      en: "Things you press to make something happen.",
      de: "Was man drückt, damit etwas passiert.",
    },
  },
  {
    id: "fields",
    title: { en: "Fields", de: "Felder" },
    job: {
      en: "Where money, dates and names are typed.",
      de: "Wo Geld, Daten und Namen getippt werden.",
    },
  },
  {
    id: "choice",
    title: { en: "Choice", de: "Auswahl" },
    job: {
      en: "Picking one of a few, or switching a filter.",
      de: "Eins aus wenigen wählen oder einen Filter schalten.",
    },
  },
  {
    id: "status",
    title: { en: "Status & identity", de: "Status & Kennung" },
    job: {
      en: "Where a thing stands, and which thing it is.",
      de: "Wo etwas steht, und was es ist.",
    },
  },
  {
    id: "feedback",
    title: { en: "Feedback", de: "Rückmeldung" },
    job: {
      en: "Telling people what happened, or what needs them.",
      de: "Sagen, was passiert ist oder was jemanden braucht.",
    },
  },
  {
    id: "overlays",
    title: { en: "Overlays", de: "Überlagerungen" },
    job: {
      en: "Layers that ask for a decision, then get out of the way.",
      de: "Ebenen, die eine Entscheidung wollen und dann verschwinden.",
    },
  },
  {
    id: "data",
    title: { en: "Data display", de: "Datenanzeige" },
    job: {
      en: "Rows, facts and trails that stay readable at Verein scale.",
      de: "Zeilen, Fakten und Verläufe, lesbar in Vereinsgröße.",
    },
  },
  {
    id: "charts",
    title: { en: "Charts", de: "Diagramme" },
    job: {
      en: "Numbers with a shape, hover-free on phones.",
      de: "Zahlen mit Form, am Handy ohne Hover.",
    },
  },
  {
    id: "frames",
    title: { en: "Page frames", de: "Seitenrahmen" },
    job: {
      en: "Headers, shells and the bars that hold a page.",
      de: "Köpfe, Hüllen und Leisten, die eine Seite tragen.",
    },
  },
  {
    id: "public",
    title: { en: "Public stage", de: "Öffentliche Bühne" },
    job: {
      en: "The glow, orbs and split cards of the public pages.",
      de: "Glühen, Kugeln und geteilte Karten der öffentlichen Seiten.",
    },
  },
];

/**
 * Where a component with no entry yet sits in the index. Keyed by register
 * slug; anything unlisted falls back by area (charts → charts, layout → frames).
 */
export const STUB_GROUP: Record<string, GroupId> = {
  "close-button": "actions",
  "inline-confirm": "actions",
  badge: "status",
  "count-badge": "status",
  money: "data",
  "entity-row": "data",
  "entity-list": "data",
  "row-actions-menu": "overlays",
  "result-balance": "data",
  pagination: "data",
  "list-head": "data",
  "list-state-line": "data",
  "search-mode": "data",
  "selection-bar": "data",
  "sort-button": "data",
  "toolbar-actions": "data",
  "toolbar-overflow": "data",
  timeline: "data",
  "timeline-item": "data",
  "stat-card": "charts",
  "stat-card-strip": "charts",
  "problem-flag": "feedback",
  "empty-state": "feedback",
  "gate-line": "feedback",
  "form-gate-line": "feedback",
  "copy-announcer": "feedback",
  "bottom-sheet": "overlays",
  "sheet-tile": "overlays",
  "doc-sheet": "overlays",
  popover: "overlays",
  "dropdown-menu": "overlays",
  combobox: "fields",
  textarea: "fields",
  label: "fields",
  "field-group": "fields",
  "date-field": "fields",
  "date-field-core": "fields",
  "date-calendar": "fields",
  "date-picker": "fields",
  checklist: "choice",
  "multiselect-chip": "choice",
  "option-grid": "choice",
  "sticky-action-bar": "frames",
  "form-footer": "frames",
  // Parts and providers with no page of their own: each sits with the
  // family that uses it (atlas-register.test.ts: no row falls through
  // to a default group).
  "info-mark": "status",
  "open-ring": "status",
  "field-messages-provider": "fields",
  "hero-pair": "fields",
  "selection-bar-messages-provider": "data",
  "filter-chip-removable": "choice",
  "filter-chip-toggle": "choice",
};

/**
 * The group of a register row with no entry of its own. A part sits with its
 * whole (SelectionBarMessagesProvider with SelectionBar, not in Data display);
 * else the row's STUB_GROUP, else its area (charts → charts, layout → frames).
 */
export function stubGroup(
  row: { slug: string; area: string },
  wholeGroup?: GroupId,
): GroupId {
  return (
    wholeGroup ??
    STUB_GROUP[row.slug] ??
    (row.area === "charts"
      ? "charts"
      : row.area === "layout"
        ? "frames"
        : "data")
  );
}

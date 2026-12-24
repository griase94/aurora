/**
 * German packs of the kit's chrome families: overlays, confirmation, the
 * submit row, copy, paging, pickers, loading and connection, toasts, rows,
 * the sign caption. Voice: du-form, quiet, no exclamation marks.
 */
import type { ChecklistMessages } from "../../components/ui/checklist/messages.js";
import type { ConfirmMessages } from "../../components/ui/inline-confirm/messages.js";
import type { CopyMessages } from "../../components/ui/copy-field/messages.js";
import type { EntityRowMessages } from "../../components/ui/entity-row/messages.js";
import type { FormMessages } from "../../components/ui/form-messages.js";
import type { OverlayMessages } from "../../components/ui/close-button/messages.js";
import type { PaginationMessages } from "../../components/ui/pagination/messages.js";
import type { PickerMessages } from "../../components/ui/combobox/messages.js";
import type { SignCaptionMessages } from "../../components/ui/hero-field/messages.js";
import type { StatusMessages } from "../../components/ui/skeleton/messages.js";
import type { ToastMessages } from "../../components/ui/toast/messages.js";

export const overlayMessagesDe: OverlayMessages = {
  close: "Schließen",
  cancel: "Abbrechen",
  pendingRefuse: "Läuft noch. Das schließt sich, sobald es fertig ist.",
  dragHandle: "Zum Schließen nach unten ziehen",
};

export const checklistMessagesDe: ChecklistMessages = {
  done: "Erledigt:",
  missing: "Fehlt:",
  fix: "Eintragen",
};

export const confirmMessagesDe: ConfirmMessages = {
  armed: (label) => `Wirklich ${label.toLowerCase()}?`,
  typeToConfirm: "Zur Bestätigung eingeben",
  typeExactly: () => ["Gib „", "“ genau so ein."],
  failed:
    "Es ist unklar, ob das geklappt hat. Lad die Seite neu und schau nach, bevor du es noch einmal versuchst.",
};

export const formMessagesDe: FormMessages = {
  submit: "Speichern",
  submitting: "Wird gespeichert …",
  missing: "Fehlt noch:",
  done: "Gespeichert",
  pending: "Wird ausgeführt …",
};

export const copyMessagesDe: CopyMessages = {
  copy: (label) => `${label} kopieren`,
  nothingToCopy: (label) => `${label} – nichts zu kopieren`,
  copied: "Kopiert",
  copiedAnnounce: (label) => `${label} kopiert`,
};

export const paginationMessagesDe: PaginationMessages = {
  label: "Seitennavigation",
  previous: "Zurück",
  next: "Weiter",
  range: ({ range, total }) => ["", range, ` von ${total}`],
};

export const pickerMessagesDe: PickerMessages = {
  placeholder: "Auswählen…",
  search: "Suchen…",
  empty: "Keine Treffer",
  remove: ({ label, value }) =>
    value ? `${label}: ${value} entfernen` : `${label} entfernen`,
};

export const statusMessagesDe: StatusMessages = {
  loading: "Lädt …",
  loadingValue: (label) => `${label} lädt …`,
  loadingList: (label) => `${label} wird geladen …`,
  offline: "Offline",
  offlineDetails: (label) => `${label}, Details`,
  offlineMessage:
    "Du bist offline. Manches lädt gerade nicht – sobald du wieder Empfang hast, geht's weiter.",
  backOnline: "Wieder online",
  ratioTotal: (total) => `von ${total}`,
};

/**
 * svelte-sonner appends its hotkey to the region's name, so the label ends
 * on it: „Benachrichtigungen, anhalten mit alt+T".
 */
export const toastMessagesDe: ToastMessages = {
  region: "Benachrichtigungen, anhalten mit",
  close: "Schließen",
  undo: "Rückgängig",
  undone: "Rückgängig gemacht",
  undoFailed:
    "Das ließ sich nicht rückgängig machen. Lad die Seite neu und prüf den Eintrag.",
};

export const entityRowMessagesDe: EntityRowMessages = {
  open: (title) => `${title} öffnen`,
};

const KIND_DE = {
  ausgabe: "Ausgabe",
  einnahme: "Einnahme",
  spende: "Spende",
} as const;

export const signCaptionMessagesDe: SignCaptionMessages = {
  caption: ({ type, sign }) => [
    "Wird als ",
    KIND_DE[type],
    ` mit ${sign === "minus" ? "Minus" : "Plus"} gebucht.`,
  ],
};

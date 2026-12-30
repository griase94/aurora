/** German pack of the fileField family. Voice: du-form, quiet, no exclamation marks. */
import type { FileFieldMessages } from "../../components/ui/file-field/messages.js";

export const fileFieldMessagesDe: FileFieldMessages = {
  choose: "Datei auswählen",
  photo: "Foto aufnehmen",
  orDrop: "oder hier ablegen",
  dropHere: "Datei hier ablegen",
  none: "Noch keine Datei",
  allowed: ({ types, limit }) =>
    types && limit ? `${types}, bis ${limit}` : (types ?? `Bis ${limit}`),
  kind: ({ kind }) =>
    ({ image: "Bild", video: "Video", audio: "Audio", text: "Text" })[kind],
  preparing: ({ percent }) =>
    percent ? `Wird vorbereitet … ${percent}` : "Wird vorbereitet …",
  wait: "Warte, bis die Datei fertig ist, oder brich ab.",
  chosen: ({ name }) => `${name} ausgewählt`,
  replace: ({ name }) => `${name} ersetzen`,
  replaceShort: "Ersetzen",
  remove: ({ name }) => `${name} entfernen`,
  cancel: ({ name }) => `${name} abbrechen`,
  open: ({ name }) => `${name} in neuem Tab öffnen`,
  tooLarge: ({ name, limit }) =>
    `${name} ist zu groß. Wähle eine Datei bis ${limit}.`,
  wrongType: ({ name, types }) =>
    types
      ? `${name} hat einen anderen Typ. Hier passt: ${types}.`
      : `${name} hat einen Typ, der hier nicht passt.`,
  unreadable: ({ name }) => `${name} ist leer oder lässt sich nicht lesen.`,
  failed: ({ name }) =>
    `${name} ließ sich nicht vorbereiten. Versuch es noch einmal.`,
  several: ({ count }) =>
    `Du hast ${count} Dateien abgelegt. Hier passt nur eine.`,
  kept: ({ name }) => `${name} bleibt.`,
  required: "Wähle eine Datei.",
  readonly: "Nur lesen",
};

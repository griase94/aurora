/**
 * German pack for the Aurora form-field family (product layer).
 *
 * The reference app speaks German; Aurora core does not. This file is what the
 * app hands to <FieldMessagesProvider> (or setFieldMessages) at its root.
 * A future app ships its own pack beside its own copy instead of editing
 * the core. Voice: du-form, quiet, no exclamation marks.
 */
import {
  intlListParts,
  type FieldMessages,
} from "../../components/ui/field-messages/index.js";

export const fieldMessagesDe: FieldMessages = {
  change: "Ändern",
  overridden: (label) => `${label}: eigener Wert`,
  restored: (label, source, value) => `${label}: wieder ${source}, ${value}`,
  resetName: (label, source) => `${label} zurücksetzen: ${source}`,
  gateCount: (open) => `Noch ${open} offen`,
  gateDone: "Alles da",
  gateDivider: "·",
  // "Kund:in, Betrag und Datum"
  listParts: intlListParts("de"),
  sectionComplete: "(vollständig)",
  optional: "optional",
  required: "erforderlich",
  // Cute, not scolding: the list under it says what exactly.
  summaryTitle: (count) =>
    count === 1
      ? "Eine Sache noch, dann passt’s"
      : `Noch ${count} Sachen, dann passt’s`,
  summaryEcho: (count) =>
    count === 1
      ? "Eine Sache fehlt noch, sie steht oben."
      : `Noch ${count} Sachen offen, die Liste steht oben.`,
};

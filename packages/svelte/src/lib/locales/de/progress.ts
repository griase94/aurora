/** German pack of the progress family. Voice: du-form, quiet, no exclamation marks. */
import type { ProgressMessages } from "../../components/ui/progress/messages.js";

export const progressMessagesDe: ProgressMessages = {
  jobAmount: ({ value, max }) => `${value} von ${max}`,
  jobRunning: "Läuft",
  jobFinishing: "Wird abgeschlossen",
  jobDone: "Fertig",
  jobFailed: "Fehlgeschlagen",
  jobStoppedAt: ({ state, readout }) => `${state}, ${readout}`,
  jobAnnounced: ({ label, words }) => `${label}, ${words}`,
};

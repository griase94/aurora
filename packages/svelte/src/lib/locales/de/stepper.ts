/** German pack of the stepper family. Voice: du-form, quiet, no exclamation marks. */
import type { StepperMessages } from "../../components/ui/stepper/messages.js";
import { plural } from "../plural.js";

export const stepperMessagesDe: StepperMessages = {
  done: "erledigt",
  current: "aktuell",
  upcoming: "steht noch aus",
  blocked: "Blockiert",
  failed: "Fehlgeschlagen",
  stopped: "Abgebrochen",
  skipped: "Übersprungen",
  position: ({ step, count }) => `Schritt ${step} von ${count}`,
  notStarted: ({ count, figure }) =>
    plural("de", count, { one: "1 Schritt", other: `${figure} Schritte` }),
  complete: "Alle Schritte erledigt",
};

/** German pack of the number family. Voice: du-form, quiet, no exclamation marks. */
import type { NumberMessages } from "../../components/ui/number-field/messages.js";

export const numberMessagesDe: NumberMessages = {
  increase: "Erhöhen",
  decrease: "Verringern",
  toggleSign: "Vorzeichen wechseln",
  numbersOnly: "Hier passen nur Zahlen.",
  adjusted: (value) => `Auf ${value} gesetzt, den nächsten erlaubten Wert.`,
  atLeast: (min) => `Mindestens ${min}.`,
  atMost: (max) => `Höchstens ${max}.`,
  inSteps: (step) => `In Schritten von ${step}.`,
};

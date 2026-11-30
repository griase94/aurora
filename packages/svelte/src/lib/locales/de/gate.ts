/** German words of the gate readout (`gateReadout`, `listAnd`). */
import type { GateWords } from "../../components/ui/smart-field/gate-gap.js";

export const GATE_WORDS_DE: GateWords = {
  missing: "Fehlt noch",
  // No-break spaces: „Stimmt / noch nicht: IBAN." broke at 390.
  wrong: "Stimmt\u00a0noch\u00a0nicht",
  and: "und",
};

/**
 * How every gate reason looks. One place
 * for the pick, `GATE_GRAMMAR`:
 *   "meta" (shipped): a quiet meta line behind an hourglass, the GateReason
 *          look, because a missing field is not a warning;
 *   "chip": the amber warn chip with a triangle the forms wore earlier.
 * FormGateLine reads it as its default `grammar`; the green „Alles da“ state
 * follows the same grammar (a line in success ink, or the success chip).
 */
export type GateGrammar = "meta" | "chip";
export const GATE_GRAMMAR: GateGrammar = "meta";

/**
 * The mark a meta gate line wears when it names a WRONG value („Stimmt noch
 * nicht: IBAN.") rather than a missing one:
 *   "warn" (recommended, shipped): the warn triangle in warn ink, the text
 *          stays quiet ink. Something is wrong; an hourglass beside a red
 *          field read as „loading";
 *   "hourglass": the one gate mark for missing and wrong alike (main).
 * The chip grammar already wears the triangle for both.
 */
export type GateWrongMark = "warn" | "hourglass";
export const GATE_WRONG_MARK: GateWrongMark = "warn";

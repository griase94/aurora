/**
 * gate-gap — what a form's gate line says about one smart field.
 *
 * A form's FormGateLine counts presence („Fehlt noch: IBAN"); a smart field
 * also knows when a value is wrong. Without this the gate read „Alles da."
 * beside a field that the submit guard was about to hold. One mapping, so
 * every form words it the same way:
 *
 *  - `open`: a required field with nothing there yet, or a value still on
 *    its way (`partial`): the gate says „Fehlt noch: …".
 *  - `wrong`: a whole value that cannot be right (`invalid`, `malformed`),
 *    and a half-typed value in an OPTIONAL field: nothing is missing there,
 *    what stands is just not right yet (an optional „erika@" was listed under „Fehlt noch"). The gate says „Stimmt noch nicht: …".
 *  - `null`: nothing to say (valid, unusual, or empty and optional).
 */
import type { Verdict } from "./timing.js";

export type GateGap = "open" | "wrong" | null;

export function gateGap(
  verdict: Verdict | null | undefined,
  required = false,
): GateGap {
  if (!verdict || verdict === "empty") return required ? "open" : null;
  if (verdict === "partial") return required ? "open" : "wrong";
  if (verdict === "invalid" || verdict === "malformed") return "wrong";
  return null;
}

/** What `gateVerdict` reads from a field's `onstate`. */
export interface GateFieldState {
  verdict: Verdict;
  focused: boolean;
  /** NaN while the field has no honest count yet (the IBAN registry is loading). */
  progress: number;
  /**
   * The problem the field is showing right now (its line and red edge), or
   * null. SmartField's `onstate` carries it; a hand-made state may omit it.
   */
  shown?: unknown;
}

/**
 * The verdict a gate may judge: the one the field itself shows, not the
 * keystroke's. Feed it to `gateGap` instead of `st.verdict`. The rule is
 * one sentence: the gate names a field exactly when the field says what is
 * wrong with it.
 *
 *  - A field that shows its problem counts, focused or not. After a refused
 *    press the guard focuses the field it held; the gate must keep naming it
 *    („Stimmt noch nicht: IBAN"), never flip to „Passt" under the red field
 *    (the focus rule below turned the gate green at the refusal).
 *  - A problem the field does not show yet does not count: a value still
 *    being typed („Stimmt noch nicht: IBAN" flashed at every pause), a
 *    half value nobody was asked about (a stored IBAN cut short while the
 *    registry loads, a restored draft). A form that edits stored records
 *    lets its fields judge what they were handed (`timing.judgeStored`), so
 *    a stored half value shows its sentence, and counts, when the form opens.
 *  - A wrong whole value (`invalid`, `malformed`) at rest counts even without
 *    a sentence: the submit guard will hold it.
 *
 * `null` reads as no verdict: `gateGap(null, true)` is still „open".
 */
export function gateVerdict(st: GateFieldState): Verdict | null {
  const v = st.verdict;
  if (v !== "partial" && v !== "invalid" && v !== "malformed") return v;
  if (st.shown) return v;
  if (st.focused || v === "partial") return null;
  return v;
}

/** The gate line's words (English default; a form in another language passes its own). */
export interface GateWords {
  missing: string;
  wrong: string;
  and: string;
}

export const GATE_WORDS_EN: GateWords = {
  missing: "Still missing",
  // No-break space: the phrase never breaks inside at 390 px.
  wrong: "Not\u00a0right\u00a0yet",
  and: "and",
};

/**
 * A field name inside the line never breaks at its own hyphen: „E-Mail"
 * broke into „E-" / „Mail." in a 390 footer. A non-breaking hyphen
 * between two letters; a suspended hyphen („Vor- und Nachname") stays.
 */
function glue(label: string): string {
  return label.replace(/(\p{L})-(\p{L})/gu, "$1‑$2");
}

/** "A", "A and B", "A, B and C" (the separator word is the pack's). */
export function listAnd(items: readonly string[], and = GATE_WORDS_EN.and): string {
  const g = items.map(glue);
  if (g.length <= 1) return g.join("");
  return `${g.slice(0, -1).join(", ")} ${and} ${g[g.length - 1]}`;
}

/**
 * One gate readout from what is missing and what is wrong, BOTH said when
 * both stand (a wrong IBAN hid behind „Fehlt noch: …" until every other gap was closed). `null` when the gate has nothing against the submit; the
 * form then says its own all-clear. Pass `wrong` on to FormGateLine.
 */
export function gateReadout(
  missing: readonly string[],
  wrong: readonly string[],
  words: GateWords = GATE_WORDS_EN,
): { ok: false; text: string; wrong: boolean } | null {
  const parts: string[] = [];
  if (missing.length) parts.push(`${words.missing}: ${listAnd(missing, words.and)}`);
  if (wrong.length) parts.push(`${words.wrong}: ${listAnd(wrong, words.and)}`);
  // `wrong`: the line names a wrong value; FormGateLine marks it.
  return parts.length
    ? { ok: false, text: `${parts.join(" · ")}.`, wrong: wrong.length > 0 }
    : null;
}

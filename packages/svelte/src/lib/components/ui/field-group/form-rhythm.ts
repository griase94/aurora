/**
 * Form rhythm: one pitch for every field of a form.
 *
 * The pitch is the way from a field's frame to the next field's label. It is
 * the same whether a field says something or not: the one line under the frame
 * (a hint, an error, what a smart field answers) stands inside the pitch.
 *
 *   tight    16  no room kept: a sentence opens its row, and the form moves
 *   regular  32  a one-line sentence fits, nothing moves (the default)
 *   roomy    40  the same with more air; a row of chips fits too
 *
 * A dense scope (`data-aurora-density="compact"`) is `tight` until a rhythm is
 * named. Any other pitch is the token itself: `--au-form-row-gap: 1.75rem` on
 * the form.
 *
 * Name it app-wide with the context's `formRhythm` (`provideAurora`,
 * `AuroraRoot`), for one form with `Fieldset`'s `rhythm` or
 * `formRhythmAttrs(rhythm)` on any element. The fields of a `Fieldset` keep
 * one pitch by themselves; a form without one takes the class `form-rows`.
 */
export type FormRhythm = "tight" | "regular" | "roomy";

/** Every rhythm, from the densest. */
export const FORM_RHYTHMS: readonly FormRhythm[] = Object.freeze(["tight", "regular", "roomy"]);

/**
 * The attribute that names the rhythm of a scope; nothing when the caller
 * names none, so the scope around it stays in effect.
 *
 *   <form class="form-rows flex flex-col" {...formRhythmAttrs("roomy")}>
 */
export function formRhythmAttrs(
  rhythm: FormRhythm | null | undefined,
): { "data-aurora-form-rhythm"?: FormRhythm } {
  return rhythm ? { "data-aurora-form-rhythm": rhythm } : {};
}

/**
 * Form rhythm: one pitch for every field of a form.
 *
 * The pitch is the way from a field's frame to the next field's label. It is
 * the same whether a field says something or not: the one line under the frame
 * (a hint, an error, what a smart field answers) stands inside the pitch. A
 * form is a `Fieldset`, or a stack of fields with the class `form-rows`;
 * outside one a field keeps its own height.
 *
 *   auto         follows the screen: tight on a phone, snug from 48rem (the default)
 *   tight    16  no room kept: a sentence opens its row, and the form moves
 *   snug     20  close at rest: a one-line sentence moves what follows by 12
 *   regular  32  a one-line sentence fits, nothing moves
 *   roomy    40  the same with more air; a row of chips fits too
 *
 * A dense scope (`data-aurora-density="compact"`) starts at `tight`; a rhythm
 * named on it or inside it wins. Any other pitch is the token itself:
 * `--au-form-row-gap: 2.25rem` on the form. It counts from 1rem (the gap between two fields) up; under 2rem a
 * sentence opens its row, as in `snug`.
 *
 * Name it app-wide with the context's `formRhythm` (`provideAurora`,
 * `AuroraRoot`), for one form with `Fieldset`'s `rhythm` or
 * `formRhythmAttrs(rhythm)` on the form. On an element inside a form it holds
 * for that part: `tight` on a row where a button stands beside a field.
 */
export type FormRhythm = "auto" | "tight" | "snug" | "regular" | "roomy";

/** Every rhythm: the one that follows the screen, then from the densest. */
export const FORM_RHYTHMS: readonly FormRhythm[] = Object.freeze(["auto", "tight", "snug", "regular", "roomy"]);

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

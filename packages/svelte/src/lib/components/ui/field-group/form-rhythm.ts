/**
 * Form rhythm: one pitch for every field of a form.
 *
 * The pitch is the way from a field's frame to the next field's label. It is
 * the same whether a field speaks up or not: the one line under the frame (an
 * error, what a smart field answers) stands inside the pitch. A hint, there
 * from the start, keeps 16 px of its own below it (12 at `dense`). A
 * form is a `Fieldset`, or a stack of fields with the class `form-rows`;
 * outside one a field keeps its own height.
 *
 *   auto         follows the screen: dense on a phone, snug from 48rem (the default);
 *                in a Dialog or Sheet dense on a phone, tight from 48rem
 *   dense    12  the label 5 px over its control: more of the form on a phone's screen
 *   tight    16  no room kept: a sentence opens its row, and the form moves
 *   snug     20  close at rest: a one-line sentence moves what follows by 19
 *   regular  32  a one-line sentence fits, nothing moves
 *   roomy    40  the same with more air; a row of chips fits too
 *
 * A compact scope (`data-aurora-density="compact"`) is `dense` on a phone too and
 * stops at `tight` from 48rem; a rhythm named on it or inside it wins. Any other pitch is the token itself:
 * `--au-form-row-gap: 2.25rem` on the form, from 0.625rem up; under 2rem a
 * sentence opens its row, as in `snug`.
 *
 * Name it app-wide with the context's `formRhythm` (`provideAurora`,
 * `AuroraRoot`), for one form with `Fieldset`'s `rhythm` or
 * `formRhythmAttrs(rhythm)` on the form. On an element inside a form it holds
 * for that part: `tight` on a row where a button stands beside a field.
 */
export type FormRhythm = "auto" | "dense" | "tight" | "snug" | "regular" | "roomy";

/** Every rhythm: the one that follows the screen, then from the densest. */
export const FORM_RHYTHMS: readonly FormRhythm[] = Object.freeze(["auto", "dense", "tight", "snug", "regular", "roomy"]);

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

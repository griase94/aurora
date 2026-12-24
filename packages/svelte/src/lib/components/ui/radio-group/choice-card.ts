import { getContext } from "svelte";

/**
 * The look of a card one chooses from: RadioGroup's with `layout="cards"` and
 * OptionGrid's. One stylesheet (radio-group.css) draws both.
 *
 *  - `dot`: a filled mark with a light core, a strong edge round the chosen
 *    card, the label in the size of a field's value.
 *  - `ring`: an open circle with a dot in it, one thin edge, a lower card with
 *    a smaller label.
 *
 * Set per use with the `variant` prop, or app-wide with the context's
 * `choiceCardVariant` (`provideAurora`, `AuroraRoot`); a prop wins.
 */
export type ChoiceCardVariant = "dot" | "ring";

/**
 * The library default, drawn where neither the prop nor the context names one.
 * @default "dot"
 */
export const CHOICE_CARD_VARIANT: ChoiceCardVariant = "dot";

type Looks = { readonly choiceCardVariant?: ChoiceCardVariant } | undefined;

/**
 * The look in effect: `own`, else the app's, else the library's. Reads the
 * context by its well-known key, as `useWords` does, so a card does not pull in
 * the whole context. Call it during component initialisation and read the
 * getter in `$derived` or markup.
 */
export function useChoiceCardVariant(
  own: () => ChoiceCardVariant | undefined,
): () => ChoiceCardVariant {
  const aurora = getContext<Looks>(Symbol.for("aurora.context"));
  return () =>
    own() ??
    (
      aurora ??
      (globalThis as { [k: symbol]: Looks })[Symbol.for("aurora.fallback")]
    )?.choiceCardVariant ??
    CHOICE_CARD_VARIANT;
}

/**
 * What marks a chosen radio of a list; a card's mark is its `variant`. A comparison knob: groups ship with
 * `RADIO_INDICATOR`, and the `indicator` prop exists to show the options side
 * by side (a docs page, a design review). Imported from the unstable
 * `@aurora/svelte/studio-looks` entry; it may change or go away in a 0.x minor.
 *
 *  - `filled`: a disc filled in the selected colour with a light dot, the
 *    language of the filled checkbox.
 *  - `ring`: a ring in the selected colour with a dot of the same colour.
 */
export type RadioIndicator = "filled" | "ring";

/**
 * The shipped radio indicator.
 * @default "filled"
 */
export const RADIO_INDICATOR: RadioIndicator = "filled";

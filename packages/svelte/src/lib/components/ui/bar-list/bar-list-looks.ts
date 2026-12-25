/**
 * What the bars of a BarList stand on. A comparison knob: lists ship with
 * `BAR_LIST_RULER`, and the `ruler` prop exists to show the options side by
 * side (a docs page, a design review). Imported from the unstable
 * `@aurora/svelte/studio-looks` entry; it may change or go away in a 0.x minor.
 *
 *  - `track`: a quiet track in every row, with a mark at zero.
 *  - `line`: no track, one line at zero.
 */
export type BarListRuler = "track" | "line";

/**
 * The shipped ruler.
 * @default "track"
 */
export const BAR_LIST_RULER: BarListRuler = "track";

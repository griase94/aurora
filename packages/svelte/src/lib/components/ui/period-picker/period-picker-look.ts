/**
 * How the PeriodPicker is drawn. A comparison knob: it ships with
 * `PERIOD_PICKER_LOOK`, and the `look` prop exists to show the options side
 * by side (a docs page, a design review). Imported from the unstable
 * `@aurora/svelte/studio-looks` entry; it may change or go away in a 0.x
 * minor.
 *
 *  - `joined`: one frame around the steps and the label.
 *  - `split`: a bare label in a title's size with two quiet steps after it.
 *  - `caption`: joined, with the status word on a second line.
 */
export type PeriodPickerLook = "joined" | "split" | "caption";

/**
 * The shipped look.
 * @default "joined"
 */
export const PERIOD_PICKER_LOOK: PeriodPickerLook = "joined";

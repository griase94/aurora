/**
 * How the mark of the current step is drawn. A comparison knob: steppers ship
 * with `STEPPER_CURRENT_MARK`, and the `currentMark` prop exists to show the
 * options side by side (a docs page, a design review). Imported from the
 * unstable `@aurora/svelte/studio-looks` entry; it may change or go away in a
 * 0.x minor.
 *
 *  - `ring`: a ring and the number in the brand's ink, on its soft tint.
 *  - `solid`: a flat disc in the primary fill with the number on it.
 *  - `halo`: the ring with a wider band of the tint around it.
 */
export type StepperCurrentMark = "ring" | "solid" | "halo";

/**
 * The shipped mark of the current step.
 * @default "ring"
 */
export const STEPPER_CURRENT_MARK: StepperCurrentMark = "ring";

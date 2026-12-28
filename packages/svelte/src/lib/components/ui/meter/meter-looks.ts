/**
 * The fill of a bar that asks for nothing. A comparison knob: meters ship with
 * `METER_FILL`, and the `restingFill` prop exists to show the options side by
 * side (a docs page, a design review). Imported from the unstable
 * `@aurora/svelte/studio-looks` entry; it may change or go away in a 0.x minor.
 * An app that wants another fill sets `--au-meter-fill`.
 *
 *  - `ink`: the body ink. A figure is a quantity, not a judgement.
 *  - `brand`: the primary text colour.
 *  - `soft`: the mark of the open tone.
 */
export type MeterFill = "ink" | "brand" | "soft";

/**
 * The shipped resting fill.
 * @default "ink"
 */
export const METER_FILL: MeterFill = "ink";

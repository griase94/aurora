/**
 * Where a NumberField's step buttons stand.
 *
 *  - `auto`: a pair at the end for a mouse, one on each side for a finger.
 *  - `trailing`: the pair at the end.
 *  - `split`: one on each side.
 *  - `stacked`: two small arrows for a mouse, one on each side for a finger.
 *  - `none`: the keys alone.
 *
 * Set per use with NumberField's `steppers`, or app-wide with the context's
 * `numberSteppers` (`provideAurora`, `AuroraRoot`); a prop wins.
 */
export type NumberFieldSteppers = "auto" | "trailing" | "split" | "stacked" | "none";

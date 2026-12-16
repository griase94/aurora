/**
 * What a Switch shows to tell on from off besides colour. A comparison knob:
 * switches ship with `SWITCH_THUMB_GLYPH`, and the `thumbGlyph` prop exists to
 * show the options side by side (a docs page, a design review). Imported from
 * the unstable `@aurora/svelte/studio-looks` entry; it may change or go away
 * in a 0.x minor.
 *
 *  - `check`: the thumb holds a check while on.
 *  - `plain`: a plain thumb; position and colour carry the state.
 *  - `marks`: I and O marks in the track, the thumb stays plain.
 */
export type SwitchThumbGlyph = "check" | "plain" | "marks";

/**
 * The shipped thumb glyph.
 * @default "check"
 */
export const SWITCH_THUMB_GLYPH: SwitchThumbGlyph = "check";

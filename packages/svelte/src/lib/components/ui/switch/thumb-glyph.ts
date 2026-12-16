/**
 * What a Switch shows to tell on from off besides colour.
 *
 *  - `check`: the thumb holds a check while on.
 *  - `plain`: a plain thumb; position and colour carry the state.
 *  - `marks`: I and O marks in the track, the thumb stays plain.
 *
 * Set per use with the `thumbGlyph` prop, or app-wide with the context's
 * `switchThumbGlyph` (`provideAurora`, `AuroraRoot`); a prop wins.
 */
export type SwitchThumbGlyph = "check" | "plain" | "marks";

/**
 * The library default, drawn where neither the prop nor the context names one.
 * @default "check"
 */
export const SWITCH_THUMB_GLYPH: SwitchThumbGlyph = "check";

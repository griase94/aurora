/**
 * Where the icon tile stands beside a text of many lines. A comparison knob:
 * notices ship with `CALLOUT_TILE_PLACE`, and the `tilePlace` prop exists to
 * show the options side by side (a docs page, a design review). Imported from
 * the unstable `@aurora/svelte/studio-looks` entry; it may change or go away
 * in a 0.x minor.
 *
 *  - `middle`: centred on the whole text block.
 *  - `lead`: centred on the first two lines, so a long notice starts with its
 *    tile and title together. Up to two lines both look the same.
 */
export type CalloutTilePlace = "middle" | "lead";

/**
 * The shipped place of the icon tile.
 * @default "middle"
 */
export const CALLOUT_TILE_PLACE: CalloutTilePlace = "middle";

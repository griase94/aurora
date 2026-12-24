/**
 * Where the icon tile (in a `compact` callout any icon) stands beside a text of
 * many lines. Imported from the
 * unstable `@aurora/svelte/studio-looks` entry.
 *
 *  - `lead`: centred on the first two lines, so a long notice starts with its
 *    tile and title together.
 *  - `middle`: centred on the whole text block. The place it had before; kept
 *    for an app that has not moved yet, and gone in a later 0.x minor.
 *
 * Up to two lines both look the same.
 */
export type CalloutTilePlace = "lead" | "middle";

/**
 * The shipped place of the icon tile.
 * @default "lead"
 */
export const CALLOUT_TILE_PLACE: CalloutTilePlace = "lead";

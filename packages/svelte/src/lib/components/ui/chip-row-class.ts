/**
 * Internal class helper: FilterChips wears it; no entry exports it.
 */

/**
 * The gap between chips: 8px beside each other. Under each other none: a chip's
 * hit area is taller than its capsule (44 over 34 under a finger, 40 over 30
 * under a mouse), so wrapped lines stand 10px apart to the eye and their
 * targets touch. A row gap
 * on top drew them 18px apart, and one wrapped filter read as several rows.
 * `--au-filter-chips-row-gap` adds one.
 */
export const CHIP_GAP = "gap-x-2 gap-y-(--au-filter-chips-row-gap,0px)";

/**
 * A row of filter chips that wraps, at every width. The chips keep their label
 * width and are cut only where one alone is wider than the row.
 */
export const CHIP_ROW = `flex flex-wrap items-center ${CHIP_GAP} [&>*]:shrink-0`;

/**
 * A row that may be longer than its box is two elements: the scroller
 * (CHIP_SCROLLER, the group a screen reader names) and the line of chips in it
 * (CHIP_LINE). While the row is narrower than 34rem the chips stand in one line
 * that scrolls; from 34rem they wrap and nothing scrolls. The row's own width
 * decides, never the window's: a list in a 400px column of a wide window takes
 * the phone's form.
 *
 * Why a length and no container query: a container is laid out as if it were
 * empty, and a chip row often takes its width from its chips (a toolbar, the
 * view tabs, an app's own flex row). There it would fall to nothing. A
 * percentage reads the same width without that price. `(33.74rem - 100%) * 9999`
 * is far more than any line of chips while the row is narrower than 34rem
 * (0.25rem of it is the scroller's padding), and negative from there on. So the
 * line is as long as its chips need (`max-w-max`) or as wide as the row.
 *
 * What the scroller needs besides:
 *
 *  - It clips on all four sides, so it has room for the active chip's glow (3px
 *    down, 10px of blur) and for a focus ring: 12px above, below and at the
 *    start, taken back by the margins. While chips are hidden the start keeps
 *    4px, or a scrolled chip would show under a control before the row. The
 *    scroller lets the pointer through, so this room never covers a neighbour;
 *    the line takes it.
 *  - `max-w-none`: a host that caps its children at `100%` would cut the room
 *    that the start margin adds, and a row that fits would scroll by it.
 *  - Only a row that is longer than its box (`data-overflow`, measured by
 *    `overflowFade`) gets a clearance behind its last chip, as long as the fade
 *    (2.5rem), so the chosen chip comes to rest clear of it. The line takes it
 *    back with a negative margin: the row's own width must not depend on it.
 *    Where the chips give the row its width, beside a neighbour that shrinks, the
 *    clearance would otherwise make the row wide enough to need none, and so on
 *    without end.
 */
export const CHIP_SCROLLER =
  "group/chips scroll-x-quiet max-w-none! min-w-0 -my-3 -ms-3 py-3 ps-3 pointer-events-none " +
  "data-[overflow]:-ms-1 data-[overflow]:ps-1 data-[overflow]:scroll-ps-1 data-[overflow]:scroll-pe-10";

export const CHIP_LINE =
  `${CHIP_ROW} pointer-events-auto w-[max(100%,(33.74rem-100%)*9999)] max-w-max ` +
  "group-data-[overflow]/chips:pe-10 group-data-[overflow]/chips:-me-10";

/**
 * How the scroller ends: in its column, or under the page gutter (`bleed`). The
 * gutter belongs to the page, so here the window decides: from 40rem the row
 * ends in its column, or it would hang 1rem out of a pane.
 */
export const CHIP_END = {
  column: "pe-1",
  gutter: "pe-1 max-sm:-me-4 max-sm:pe-5 snap-x snap-proximity overscroll-x-contain",
} as const;

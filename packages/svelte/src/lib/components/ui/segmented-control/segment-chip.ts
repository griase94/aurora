/**
 * The chosen chip of a segmented track, on `SegmentedControl` and on Tabs
 * `variant="segmented"`.
 *
 *  - `edged`: a second hairline over the one its lift (`elev-1`) draws, so the
 *    edge is about twice as strong and the chip stands off the well.
 *  - `plain`: the lift's own faint hairline alone.
 *
 * Set per use with the `chip` prop, or app-wide with the context's
 * `segmentChip` (`provideAurora`, `AuroraRoot`); a prop wins. Any other edge:
 * the hook `--segment-chip-edge`, which `edged` reads and
 * `plain` does not.
 */
export type SegmentChip = "edged" | "plain";

/**
 * The library default, drawn where neither the prop nor the context names one.
 * @default "edged"
 */
export const SEGMENT_CHIP: SegmentChip = "edged";

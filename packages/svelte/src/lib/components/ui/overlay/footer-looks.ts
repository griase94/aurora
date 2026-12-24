/**
 * How the actions of a footer stand on a phone, where its Dialog or Sheet is
 * docked or fullscreen: `inline` side by side in one row, which breaks where
 * the words do not fit, the act last; `stacked` each on a line of its own, the
 * act at the bottom. Wider, both are one row at the inline end.
 */
export type OverlayActions = "inline" | "stacked";

/**
 * The library default, drawn where neither the footer's `layout` nor the
 * context's `overlayActions` names one.
 * @default "inline"
 */
export const OVERLAY_ACTIONS: OverlayActions = "inline";

/**
 * What says that the contents of a Dialog or Sheet go on under its pinned
 * header and footer: `fade` they dissolve towards them, `line` a hairline,
 * `both` the two together.
 */
export type OverlayScrollEdge = "fade" | "line" | "both";

/**
 * The library default, drawn where neither the surface's `scrollEdge` nor the
 * context's `overlayScrollEdge` names one.
 * @default "fade"
 */
export const OVERLAY_SCROLL_EDGE: OverlayScrollEdge = "fade";

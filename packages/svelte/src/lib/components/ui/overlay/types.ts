/**
 * The overlay family's shared vocabulary: every overlay (Dialog, Sheet,
 * Popover, menus) speaks these types, so a reason, a side or a focus rule
 * means the same on every surface.
 */

/** How a surface left: the reason travels with `onDismiss`. */
export type OverlayDismissReason =
  /** The Esc key. */
  | "escape"
  /** A press on the scrim, a press outside an anchored surface, or focus leaving it. */
  | "outside"
  /** The X or a Close part. */
  | "close-button"
  /** A Cancel act (a confirm's cancel, a Close part marked as cancel). */
  | "cancel"
  /** The platform Back (CloseWatcher), or Back over a history entry the surface owns. */
  | "back"
  /** A released drag past the threshold (docked and bottom surfaces). */
  | "drag";

/** What `onDismiss` receives. */
export interface OverlayDismissDetails {
  /** The gesture that dismissed the surface; the first one wins per open cycle. */
  reason: OverlayDismissReason;
}

/** Logical sides: `start` and `end` follow the writing direction. */
export type OverlaySide = "top" | "bottom" | "start" | "end";

/** Where an anchored surface lines up along its side. */
export type OverlayAlign = "start" | "center" | "end";

/**
 * Where focus lands on open, the same union on every overlay: `auto` (the
 * first focusable control, or the surface), `title`, `none` (stays where
 * it was), or a function that returns the element.
 */
export type OverlayInitialFocus = "auto" | "title" | "none" | (() => HTMLElement | null);

/**
 * The resolved presentation a surface stamps as `data-presentation`:
 * `centered` (a dialog in the middle), `docked` (at the bottom edge),
 * `fullscreen`, `anchored` (at its trigger) or `sheet` (an anchored surface
 * shown as a bottom sheet).
 */
export type OverlayPresentation = "centered" | "docked" | "fullscreen" | "anchored" | "sheet";

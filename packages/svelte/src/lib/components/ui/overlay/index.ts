/**
 * The overlay foundation: what every overlay (Dialog, Sheet, Popover, menus)
 * shares, so the family places, dismisses, layers and returns focus one way.
 */
export type {
  OverlayAlign,
  OverlayDismissDetails,
  OverlayDismissReason,
  OverlayInitialFocus,
  OverlayPresentation,
  OverlaySide,
} from "./types.js";
export type { OverlayActions, OverlayScrollEdge } from "./footer-looks.js";
export {
  default as OverlayScope,
  type OverlayScopeProps,
} from "./OverlayScope.svelte";
export { getOverlayPortal, setOverlayPortal, useOverlayPortal } from "./portal.js";
export { framedOverlays, setFramedOverlays } from "./framed.js";
export {
  overlayPresentation,
  type OverlayPresentationState,
} from "./presentation.svelte.js";
export { useNavigateFromOverlay } from "./navigate.js";
export { HIDE_OUTSIDE_KEEP, hideOutside, ignoreToasterPress } from "./hide-outside.js";
export { focusFallback, returnFocus } from "./focus.js";
export {
  createOverlayBack,
  type OverlayBack,
  type OverlayBackOptions,
  type OverlayBackProps,
} from "./back.svelte.js";
export {
  openModals,
  pushOpenModal,
  topModal,
  UNNESTED_MODAL_WARNING,
} from "./modal-stack.js";

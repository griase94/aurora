import {
  framedOverlays as overlayFramedOverlays,
  setFramedOverlays as overlaySetFramedOverlays,
} from "../overlay/framed.js";

/**
 * Handbuch helper: content props that keep an overlay opened inside an
 * OverlayFrame from taking over the docs page (no focus trap, no scroll lock,
 * no dismissal by a click elsewhere on the page or by Esc, no autofocus
 * jump). A framed overlay is a picture: an Esc meant for a real dialog on
 * the page (Atlas's quick look) closed a framed one instead.
 */
export const FRAMED = {
  trapFocus: false,
  preventScroll: false,
  interactOutsideBehavior: "ignore",
  escapeKeydownBehavior: "ignore",
  onOpenAutoFocus: (e: Event) => e.preventDefault(),
  onCloseAutoFocus: (e: Event) => e.preventDefault(),
} as const;

/**
 * @deprecated since 0.4, remove in 0.5: use `setFramedOverlays` from `@aurora/svelte/overlay`.
 */
export const setFramedOverlays: () => void = overlaySetFramedOverlays;

/**
 * @deprecated since 0.4, remove in 0.5: use `framedOverlays` from `@aurora/svelte/overlay`.
 */
export const framedOverlays: () => boolean = overlayFramedOverlays;

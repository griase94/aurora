import { getContext, setContext } from "svelte";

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

const FRAMED_KEY = Symbol("framed-overlays");

/**
 * Marks every overlay below this component as a picture (a specimen
 * page, a Handbuch frame): one that opens its sheet through app glue it
 * cannot pass FRAMED to (MarkPaidControl's CellPopover) still neither locks
 * nor traps the frame. Call during component init.
 */
export function setFramedOverlays(): void {
  setContext(FRAMED_KEY, true);
}

/** Whether an ancestor marked overlays as pictures (`setFramedOverlays`). */
export function framedOverlays(): boolean {
  return getContext<boolean | undefined>(FRAMED_KEY) ?? false;
}

import { getContext, setContext } from "svelte";

const FRAMED_KEY = Symbol.for("aurora.framed-overlays");

/**
 * Marks every overlay below the calling component as a picture (a docs
 * specimen, a Handbook frame): no focus trap, no scroll lock, no dismissal
 * by Esc or by a press elsewhere, no autofocus. An overlay opened through
 * glue that cannot pass props to it still neither locks nor traps the frame.
 * Call during component initialisation.
 *
 * A frame is a cut-out: how high it is says nothing about the window it shows,
 * so nothing in it takes the form for a low window. A frame that shows a low
 * window says so with `short`.
 */
export function setFramedOverlays(frame: { readonly short?: boolean } = {}): void {
  setContext(FRAMED_KEY, frame);
}

/**
 * Whether an ancestor marked overlays as pictures (`setFramedOverlays`).
 * Call during component initialisation.
 */
export function framedOverlays(): boolean {
  return getContext(FRAMED_KEY) !== undefined;
}

/** Whether the nearest frame is a cut-out whose height counts for nothing. Internal. */
export function frameCutsHeight(): boolean {
  const frame = getContext<{ readonly short?: boolean } | undefined>(FRAMED_KEY);
  return frame !== undefined && !frame.short;
}

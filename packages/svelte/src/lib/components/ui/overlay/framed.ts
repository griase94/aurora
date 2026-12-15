import { getContext, setContext } from "svelte";

const FRAMED_KEY = Symbol.for("aurora.framed-overlays");

/**
 * Marks every overlay below the calling component as a picture (a docs
 * specimen, a Handbook frame): no focus trap, no scroll lock, no dismissal
 * by Esc or by a press elsewhere, no autofocus. An overlay opened through
 * glue that cannot pass props to it still neither locks nor traps the frame.
 * Call during component initialisation.
 */
export function setFramedOverlays(): void {
  setContext(FRAMED_KEY, true);
}

/**
 * Whether an ancestor marked overlays as pictures (`setFramedOverlays`).
 * Call during component initialisation.
 */
export function framedOverlays(): boolean {
  return getContext<boolean | undefined>(FRAMED_KEY) ?? false;
}

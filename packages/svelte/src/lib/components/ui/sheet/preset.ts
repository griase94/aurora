/**
 * Which preset renders a Sheet: BottomSheet marks its Sheet, so the grabber
 * policy `bottom-sheet` can tell it from a plain `Sheet side="bottom"`.
 * Internal: the entry does not export it.
 */
import { getContext, hasContext, setContext } from "svelte";

/** The presets built over Sheet. */
export type SheetPreset = "bottom-sheet";

const KEY = Symbol.for("aurora.sheet.preset");

/** Mark the Sheet below as `preset`. Call during component initialisation. */
export function setSheetPreset(preset: SheetPreset): void {
  setContext(KEY, preset);
}

/** The preset of the Sheet here, if any. Call during component initialisation. */
export function getSheetPreset(): SheetPreset | undefined {
  return hasContext(KEY) ? getContext<SheetPreset>(KEY) : undefined;
}

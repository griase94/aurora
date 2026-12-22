/**
 * Which preset renders a Sheet: BottomSheet marks its Sheet, so the grabber
 * policy `bottom-sheet` can tell it from a plain `Sheet side="bottom"`.
 * Internal: the entry does not export it.
 *
 * The preset marks the Sheet.Root right below it only: the Root claims the
 * mark and clears it for its children, so a plain Sheet nested in a
 * BottomSheet's content is not a bottom sheet.
 */
import { getContext, hasContext, setContext } from "svelte";

/**
 * The presets built over Sheet. `bottom-sheet-routed` is a BottomSheet whose
 * open state is a history entry the caller owns (the deprecated `isOpen`): its
 * close lands with the traversal, after the gesture.
 */
export type SheetPreset = "bottom-sheet" | "bottom-sheet-routed";

/** Set by a preset, claimed (and cleared) by the next Sheet.Root. */
const OFFERED = Symbol.for("aurora.sheet.preset");
/** The preset of the Sheet.Root above, read by its parts. */
const CLAIMED = Symbol.for("aurora.sheet.preset.claimed");

const read = (key: symbol): SheetPreset | undefined =>
  hasContext(key) ? getContext<SheetPreset | undefined>(key) : undefined;

/** Mark the Sheet.Root below as `preset`. Call during component initialisation. */
export function setSheetPreset(preset: SheetPreset): void {
  setContext(OFFERED, preset);
}

/** Sheet.Root: take the preset offered above and clear it for nested sheets. Call during component initialisation. */
export function claimSheetPreset(): void {
  setContext(CLAIMED, read(OFFERED));
  setContext(OFFERED, undefined);
}

/** The preset of the Sheet here, if any. Call during component initialisation. */
export function getSheetPreset(): SheetPreset | undefined {
  return read(CLAIMED);
}

/**
 * The overlay family's presentation policy: where an anchored surface turns
 * into a sheet, which bottom surfaces wear a grabber, and what form a long
 * menu takes on a phone. Internal: the entry does not export it. The kit's
 * own stories and specimens read it relatively to show the options side by
 * side; a per-instance `presentation` prop still overrides it.
 *
 * The override lives in Svelte context (`setOverlayPolicy`), never in module
 * state, so one server rendering many requests cannot leak a policy from one
 * to the next.
 */
import { getContext, hasContext, setContext } from "svelte";

/**
 * When an anchored surface (Popover, a picker, a facet popover) opens as a
 * bottom sheet instead:
 *
 * - `touch-small`: a coarse pointer and a small box, that is inline size
 *   under 40rem or block size under 30rem (the viewport, or the OverlayScope
 *   it sits in). A narrow desktop window with a mouse keeps its anchored
 *   surface.
 * - `never`: always anchored.
 * - `narrow-viewport`: the viewport (or the OverlayScope's box) is under
 *   768px wide, whatever the pointer.
 */
export type OverlaySheetRule = "touch-small" | "never" | "narrow-viewport";

/**
 * Which bottom surfaces wear a grabber and take a drag to dismiss:
 *
 * - `all`: every surface docked to the bottom edge (a docked dialog, a
 *   bottom sheet, a popover shown as a sheet).
 * - `bottom-sheet`: only BottomSheet.
 * - `none`: no grabber and no drag anywhere.
 */
export type OverlayGrabber = "all" | "bottom-sheet" | "none";

/**
 * What form a menu takes when it resolves `presentation="auto"` (only then:
 * a menu that is `anchored` by default stays anchored):
 *
 * - `anchored`: an anchored menu that scrolls.
 * - `sheet`: a bottom sheet holding the menu, submenus as flyouts.
 * - `drill`: a bottom sheet whose content swaps to a submenu with a Back
 *   row (a drill-in).
 */
export type OverlayMenuForm = "anchored" | "sheet" | "drill";

/** The three switches together. */
export interface OverlayPolicy {
  sheetRule: OverlaySheetRule;
  grabber: OverlayGrabber;
  menuForm: OverlayMenuForm;
}

/** The sheet rule in effect without an override. */
export const SHEET_RULE: OverlaySheetRule = "touch-small";
/** The grabber rule in effect without an override. */
export const GRABBER: OverlayGrabber = "all";
/** The long-menu form in effect without an override. */
export const MENU_FORM: OverlayMenuForm = "drill";

/** The policy in effect without an override. */
export const OVERLAY_POLICY: Readonly<OverlayPolicy> = Object.freeze({
  sheetRule: SHEET_RULE,
  grabber: GRABBER,
  menuForm: MENU_FORM,
});

const KEY = Symbol.for("aurora.overlay-policy");

/**
 * Override the policy for every overlay below the calling component, merged
 * over the nearest override above. Call during component initialisation.
 */
export function setOverlayPolicy(partial: Partial<OverlayPolicy>): OverlayPolicy {
  const next: OverlayPolicy = { ...useOverlayPolicy(), ...partial };
  setContext(KEY, next);
  return next;
}

/** The policy in effect here. Call during component initialisation. */
export function useOverlayPolicy(): OverlayPolicy {
  return (hasContext(KEY) ? getContext<OverlayPolicy>(KEY) : undefined) ?? { ...OVERLAY_POLICY };
}

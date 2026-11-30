/**
 * Which container the date picker opens in — a pure function, on purpose.
 *
 * The rule has three inputs and four interesting cases, and every one of them
 * is a real device someone in the Verein might hold. A branch that can only be
 * exercised by resizing a browser is a branch nobody tests, so it lives here as
 * data-in/data-out and the component only supplies the numbers.
 */

export type DatePickerContainer = "popover" | "sheet";

export interface PointerEnvironment {
  /** `matchMedia('(pointer: coarse)').matches` — the PRIMARY pointer is a finger. */
  coarse: boolean;
  width: number;
  height: number;
}

/** A popover needs about this much height for six week rows plus head and foot. */
const MIN_POPOVER_HEIGHT = 560;
/** Below this width a popover starts fighting the viewport edges on a phone. */
const PHONE_WIDTH = 768;

/**
 * Touch AND small ⇒ bottom sheet; everything else ⇒ popover.
 *
 * Neither half decides alone, and both halves were chosen against a device:
 *
 *  - `coarse` alone would send an iPad Pro (1024 px, plenty of room) into a
 *    sheet it does not need.
 *  - width alone would send a 700 px desktop window into a sheet, though it has
 *    a mouse and no touch at all.
 *  - the HEIGHT clause is what catches the landscape phone (844 × 390): wide
 *    enough to pass a width test, far too short for six 44 px rows. The sheet
 *    scrolls inside; a popover would simply not fit.
 *
 * Evaluated when the picker OPENS, not at mount: a window gets resized, a
 * tablet gets rotated, and the answer may legitimately differ between two
 * openings of the same field.
 */
export function pickContainer(env: PointerEnvironment): DatePickerContainer {
  const small = env.width < PHONE_WIDTH || env.height < MIN_POPOVER_HEIGHT;
  return env.coarse && small ? "sheet" : "popover";
}

/**
 * Cell size in pixels. A coarse pointer gets 44 px even inside a popover — an
 * iPad has the room for a popover but is still driven by a finger, and the WCAG
 * 2.5.8 floor of 24 px is not a target anyone wants to hit on the first try.
 */
export function cellSize(coarse: boolean): 36 | 44 {
  return coarse ? 44 : 36;
}

/** Read the live environment. Guarded so SSR and jsdom fall back to the popover. */
export function currentPointerEnvironment(): PointerEnvironment {
  if (typeof window === "undefined") {
    return { coarse: false, width: 1280, height: 800 };
  }
  return {
    coarse: window.matchMedia?.("(pointer: coarse)").matches ?? false,
    width: window.innerWidth,
    height: window.innerHeight,
  };
}

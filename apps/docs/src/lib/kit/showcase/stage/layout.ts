// How the stage lays out around a viewport frame, so that the frame is shown
// at true size whenever there is room. The stage grid is a size container; a
// frame preset puts the panel beside the stage from the container width where
// ONE frame still fits beside it at 100 %, else the panel goes under the
// stage. Two frames (Light | Dark) stand side by side only where both fit
// beside the panel; where they do not they stack in the stage column, so
// choosing Light | Dark never moves the panel (it left the screen, about 800
// px down, on a laptop).
//
// The thresholds are computed here from the device edge, the frames' gap, the
// stage's air and the panel's width (`besideAt`, `twoUpAt`). The Tailwind
// classes cannot be built at runtime (the scanner reads source text, so a
// class assembled from parts generated no rule, and the panel stood under the
// stage at every width). Each class is therefore a whole string in the tables
// below, keyed by its threshold, and tests/unit/atlas-frame-size.test.ts
// checks that the tables hold exactly the computed thresholds and that no
// class is a template.

import {
  FRAME_GAP,
  MIN_SCALE,
  SCREEN,
  outerWidth,
  type DeviceKind,
} from "./frame-size";

/** The side panel: 18.5rem wide, with a 1rem gap to the stage. */
export const PANEL_W = 296;
export const PANEL_GAP = 16;
/** The air around the frames inside the stage card (p-8 on each side), px. */
export const STAGE_AIR = 64;

type Preset = "phone" | "tablet";

/** The container width from which the panel sits beside `n` frames that fit at true size. */
export function besideAt(device: Preset, n: number): number {
  return (
    n * outerWidth(SCREEN[device], device) +
    (n - 1) * FRAME_GAP +
    STAGE_AIR +
    PANEL_W +
    PANEL_GAP
  );
}

/**
 * The container width from which two frames stand side by side at true size:
 * the panel is beside the stage by then, so it is the width of two frames
 * beside the panel.
 */
export function twoUpAt(device: Preset): number {
  return besideAt(device, 2);
}

/** Every threshold the stage uses, for the tests. */
export function thresholds(): { beside: number[]; twoUp: number[] } {
  const presets: Preset[] = ["phone", "tablet"];
  return {
    beside: presets.map((d) => besideAt(d, 1)),
    twoUp: presets.map((d) => twoUpAt(d)),
  };
}

/**
 * The width of the stage card's inside, predicted from the grid container's
 * width and the layout rule above. The scale is computed from this, not from
 * the card's measured width: that one lags a frame behind a layout change (a
 * panel that moves under the stage), and the frame was drawn at a wrong scale
 * for a frame or two. 0 when the container is not measured yet.
 */
export function stageInnerWidth(device: DeviceKind, gridW: number): number {
  if (!gridW) return 0;
  const d = device === "tablet" ? "tablet" : "phone";
  // 2 px: the card's border.
  return (gridW >= besideAt(d, 1) ? gridW - PANEL_W - PANEL_GAP : gridW) - 2;
}

/** Whether the frames' room is wide enough for a 768 frame at MIN_SCALE or better (the panel then sits under the stage). */
export function tabletFits(gridW: number): boolean {
  return (
    gridW === 0 ||
    gridW - STAGE_AIR >= outerWidth(SCREEN.tablet, "tablet") * MIN_SCALE
  );
}

/** The preset a stage draws: 768 falls back to 390 where it cannot be shown at a readable scale. */
export function effectiveVp(vp: string, gridW: number): string {
  return vp === "768" && !tabletFits(gridW) ? "390" : vp;
}

// The literal classes. Do not build these from parts.
export const BESIDE_FLUID = "xl:grid-cols-[minmax(0,1fr)_18.5rem]";
export const BESIDE_AT: Record<number, string> = {
  778: "@min-[778px]:grid-cols-[minmax(0,1fr)_18.5rem]",
  1160: "@min-[1160px]:grid-cols-[minmax(0,1fr)_18.5rem]",
};
export const TWO_UP_AT: Record<number, string> = {
  1204: "@min-[1204px]:grid-cols-2",
  1968: "@min-[1968px]:grid-cols-2",
};

/** The grid's columns: the panel under the stage, or beside it from the width one frame fits beside it. */
export function gridClass(frames: boolean, device: DeviceKind): string {
  if (!frames) return BESIDE_FLUID;
  return BESIDE_AT[besideAt(device === "tablet" ? "tablet" : "phone", 1)] ?? "";
}

/** Whether two frames stand side by side, as a class on the frames' grid. */
export function twoUpClass(device: DeviceKind, n: number): string {
  if (n < 2) return "";
  return TWO_UP_AT[twoUpAt(device === "tablet" ? "tablet" : "phone")] ?? "";
}

/** Whether `n` frames of this preset stand side by side in a grid container of `gridW` px (the panel beside them). */
export function twoUp(device: DeviceKind, n: number, gridW: number): boolean {
  const d = device === "tablet" ? "tablet" : "phone";
  return n > 1 && gridW >= besideAt(d, n);
}

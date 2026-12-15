/**
 * The edges a Sheet comes from, and how the deprecated physical names map
 * onto them. Internal helpers; the types are exported from the entry.
 */
import type { OverlaySide } from "../overlay/types.js";

/** The logical edges a Sheet comes from (stamped as `data-side`); `start` and `end` follow `dir`. */
export type SheetSide = OverlaySide;

/**
 * The physical names an older Sheet took. `left` maps to `start`, `right` to
 * `end`, so in a right-to-left page they mirror with everything else.
 * @deprecated since 0.19, remove in 0.20: use `start` or `end`.
 */
export type SheetLegacySide = "left" | "right";

/** start/end: inline size sm 20rem, md 24rem, lg 32rem. top/bottom: block size up to sm 50%, md 85%, lg 100% minus 3rem. */
export type SheetSize = "sm" | "md" | "lg";

/** The logical side for a side prop, the deprecated physical names included. */
export function resolveSheetSide(side: SheetSide | SheetLegacySide | undefined): SheetSide {
  if (side === "left") return "start";
  if (side === "right") return "end";
  return side ?? "end";
}

/**
 * The physical edge a logical side lands on under `dir`: what a test or a
 * harness compares with the surface's geometry.
 */
export function physicalSheetEdge(
  side: SheetSide,
  dir: "ltr" | "rtl",
): "left" | "right" | "top" | "bottom" {
  if (side === "start") return dir === "rtl" ? "right" : "left";
  if (side === "end") return dir === "rtl" ? "left" : "right";
  return side;
}

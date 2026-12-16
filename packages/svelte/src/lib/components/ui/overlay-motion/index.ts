import { DEV } from "esm-env";
import { tv, type VariantProps } from "tailwind-variants";
import "./overlay-motion.css";

/**
 * Overlay motion: how the surfaces that appear OVER the page move. One way in,
 * one way out, for everything.
 *
 * 1. Modal surfaces (Dialog, Sheet, BottomSheet, ConfirmDialog): they arrive on
 *    the house spring (--ease-spring, about 1 % past rest, settled by
 *    --dur-overlay, 380 ms) and leave on --ease-exit over --dur-fast. They run
 *    as TRANSITIONS from a @starting-style, so a close during the open, a drag
 *    release or a re-open during the close retargets from wherever the surface
 *    is. `overlayMotion({ travel })` composes the class: an edge for sheets,
 *    `zoom` in place, or `dock` (zoom while centred, up from the bottom edge
 *    while the surface is `data-presentation="docked"`).
 *
 * 2. Anchored surfaces (Popover, DropdownMenu): `OVERLAY_ANCHORED` fades and
 *    scales from .97 out of their trigger (the transform origin bits-ui
 *    computes), 150 ms in on --ease-out-expo, 90 ms out on --ease-exit.
 *
 * Reduced motion (the OS setting or `data-motion-reduce` on an ancestor):
 * fades only, durations unchanged.
 *
 * The overshoot variant is gone: the spring is the one arrival. The
 * `motion` prop still exists on the surfaces as a deprecated no-op that warns
 * in dev, so no caller breaks before the next major version removes it.
 */

/** @deprecated since 0.13, remove in 0.14: the spring is the only curve; drop the import. */
export const OVERLAY_MOTIONS = ["spring"] as const;
/** @deprecated since 0.13, remove in 0.14: `"overshoot"` is accepted and ignored (dev warning); drop the `motion` prop. */
export type OverlayMotion = "spring" | "overshoot";
/** @deprecated since 0.13, remove in 0.14: the spring is the only curve; drop the import. */
export const DEFAULT_OVERLAY_MOTION: OverlayMotion = "spring";

const motionWarned = new Set<string>();
/** Warn once per surface that a caller still passes the removed `motion` prop. */
export function warnOverlayMotionProp(surface: string, motion: OverlayMotion | undefined): void {
  if (!DEV || motion === undefined || motion === "spring" || motionWarned.has(surface)) return;
  motionWarned.add(surface);
  console.warn(
    `[${surface}] motion="${motion}" is gone: every overlay arrives on the spring. Drop the prop.`,
  );
}

/** Where the surface comes from: an edge (sheets), in place (`zoom`), or docked on phones (`dock`). */
export type OverlayTravel = "bottom" | "top" | "left" | "right" | "zoom" | "dock";

/**
 * The numbers behind each curve, for docs and plots. The CSS tokens are the
 * source the browser reads; a test keeps both equal.
 */
export const OVERLAY_CURVES = {
  spring: {
    token: "--ease-spring",
    ms: 380,
    label: "Spring · 450 / 35 · --dur-overlay",
  },
  exit: {
    token: "--ease-exit",
    dur: "--dur-fast",
    ms: 150,
    label: "Close · --dur-fast · --ease-exit",
  },
  anchoredIn: {
    token: "--ease-out-expo",
    dur: "--dur-fast",
    ms: 150,
    label: "Menu in · --dur-fast · --ease-out-expo, from .97",
  },
  anchoredOut: {
    token: "--ease-exit",
    dur: "--dur-instant",
    ms: 90,
    label: "Menu out · --dur-instant · --ease-exit",
  },
} as const;

/** Class composer for a modal surface; `travel` picks the direction. */
export const overlayMotion = tv({
  base: "overlay-motion",
  variants: {
    travel: {
      bottom: "overlay-travel-bottom",
      top: "overlay-travel-top",
      left: "overlay-travel-left",
      right: "overlay-travel-right",
      zoom: "overlay-travel-zoom",
      dock: "overlay-travel-dock",
    },
  },
  defaultVariants: { travel: "zoom" },
});
export type OverlayMotionVariants = VariantProps<typeof overlayMotion>;

/** The scrim behind a modal surface: a retargetable fade. */
export const OVERLAY_SCRIM_MOTION = "overlay-scrim-motion";

/**
 * The anchored overlays' motion (Popover, DropdownMenu). Set the surface's
 * transform origin beside it (`origin-(--bits-popover-content-transform-origin)`).
 */
export const OVERLAY_ANCHORED = "overlay-anchored";
/** @deprecated since 0.13, remove in 0.14: use `OVERLAY_ANCHORED`. */
export const OVERLAY_MOTION = OVERLAY_ANCHORED;

/**
 * The scrim class every overlay backdrop uses: one token, measured at least
 * 3:1 against the surface floating on it in both themes.
 */
export const OVERLAY_SCRIM = "bg-overlay-scrim";

/**
 * The corner of a modal surface. Read
 * `--overlay-radius` (a centred dialog, a side sheet's inner edge) and
 * `--overlay-radius-docked` (the top corners of a surface docked to the
 * bottom edge); both are declared in overlay-motion.css.
 */
export const OVERLAY_RADIUS = "rounded-(--overlay-radius)";
export const OVERLAY_RADIUS_DOCKED = "rounded-t-(--overlay-radius-docked) rounded-b-none";

export { FRAMED, framedOverlays, setFramedOverlays } from "./framed.js";

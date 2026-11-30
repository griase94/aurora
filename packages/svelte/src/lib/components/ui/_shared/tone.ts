/**
 * Tone in the UI kit: the vocabulary and token map from
 * packages/svelte/src/lib/styles/tone.ts (dependency-free, so domain code can name a tone),
 * plus the Lucide icon that carries each tone besides its colour.
 */
import Check from "@lucide/svelte/icons/check";
import Circle from "@lucide/svelte/icons/circle";
import CircleCheck from "@lucide/svelte/icons/circle-check";
import Clock from "@lucide/svelte/icons/clock";
import Info from "@lucide/svelte/icons/info";
import Minus from "@lucide/svelte/icons/minus";
import OctagonAlert from "@lucide/svelte/icons/octagon-alert";
import Sparkles from "@lucide/svelte/icons/sparkles";
import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
import X from "@lucide/svelte/icons/x";
import type { Component, ComponentProps } from "svelte";
import type { Tone } from "../../../styles/tone.js";
import OpenRing from "./OpenRing.svelte";
import InfoMark from "./InfoMark.svelte";

export { TONES, toneStyle, toneTokens, toneVar } from "../../../styles/tone.js";
export type { Tone, ToneTokens } from "../../../styles/tone.js";

/** A glyph component: a Lucide icon or one drawn on Lucide's grid. */
export type ToneGlyph = Component<ComponentProps<typeof Circle>>;

export { InfoMark, OpenRing };

/**
 * The icon that carries each tone besides its colour. `open` is the kit's
 * own four-dash ring (OpenRing, on its way, not there yet), the same glyph
 * a StatusPill draws in its dot slot, so open has ONE mark everywhere and
 * differs from neutral in shape as well as in hue: the two greys are the
 * pair a colour-blind reader would otherwise lose.
 */
export const toneIcon: Record<Tone, ToneGlyph> = {
  neutral: Circle,
  open: OpenRing as ToneGlyph,
  info: Info,
  success: CircleCheck,
  warn: TriangleAlert,
  critical: OctagonAlert,
  brand: Sparkles,
};

/**
 * The same glyphs for a StatusMedallion, a ROUND container: the medallion
 * is already the circle, so a settled end shows the bare check or cross
 * instead of a circle inside a circle, info the bare „i" (InfoMark), and
 * neutral a dash. Warn and brand keep their {@link toneIcon}.
 *
 * Named exception (Tone chapter): a medallion names the STEP, not the tone
 * (STATE_GLYPH: an inbox for received, a clock for in review, a shield for
 * approved, all three open), so its open glyph is the clock of waiting,
 * never the ring: a dashed ring inside the medallion's ring is a bullseye.
 * Everywhere else open is {@link OpenRing}.
 */
export const toneGlyph: Record<Tone, ToneGlyph> = {
  ...toneIcon,
  // A dash: nothing to report (a circle in the ring would be a bullseye).
  neutral: Minus,
  open: Clock,
  info: InfoMark as ToneGlyph,
  success: Check,
  critical: X,
};

/**
 * The tones that announce themselves as `role="alert"` when they appear:
 * something failed or needs a human now. Everything else is polite.
 */
export const ALERT_TONES: ReadonlySet<Tone> = new Set<Tone>([
  "warn",
  "critical",
]);

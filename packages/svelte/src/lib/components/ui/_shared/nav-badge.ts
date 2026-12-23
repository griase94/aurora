/**
 * How a navigation draws a badge: one place for the colours per tone and the
 * capped count, read by SideNav, BottomNav and the app shell's top links.
 */
import type { Tone } from "../../../styles/tone.js";

/** A badge as drawn: the count, its tone and what it means. */
export interface NavBadge {
  count: number;
  tone: Tone;
  label?: string;
}

/** The colour roles a badge reads, per tone: its tint, the text on it, and the mark a dot draws. */
const BADGE_ROLES: Record<Tone, readonly [string, string, string]> = {
  neutral: ["--au-neutral-tint", "--au-neutral-on-tint", "--au-ink-3"],
  open: ["--au-open-tint", "--au-open-on-tint", "--au-open-mark"],
  info: ["--au-info-tint", "--au-info-on-tint", "--au-info-mark"],
  success: ["--au-success-tint", "--au-success-on-tint", "--au-success-mark"],
  warn: ["--au-warn-tint", "--au-warn-on-tint", "--au-warn-mark"],
  critical: ["--au-critical-tint", "--au-critical-on-tint", "--au-critical-mark"],
  brand: ["--au-primary-tint", "--au-primary-on-tint", "--au-primary-fill"],
};

/** The custom properties a badge of `tone` paints with. */
export function navBadgeStyle(tone: Tone): string {
  const [tint, ink, mark] = BADGE_ROLES[tone];
  return `--_badge-tint: var(${tint}); --_badge-ink: var(${ink}); --_badge-mark: var(${mark})`;
}

/** The largest count a badge shows in digits. */
const BADGE_CAP = 99;

/** The count as a badge writes it: "99+" above 99. */
export const navBadgeText = (n: number): string => (n > BADGE_CAP ? `${BADGE_CAP}+` : String(n));

/**
 * The review flow the specimens tell (a submitted expense, reviewed, approved
 * or rejected, then paid out), as kit tones and words. A docs-local stand-in:
 * the specimens show how Aurora's StatusPill, Timeline and tones carry a
 * status flow, with a fabricated flow, and read no product code.
 */
import type { Tone } from "@aurora/svelte/tone";

export type ReviewStep =
  | "eingegangen"
  | "in_pruefung"
  | "geprueft"
  | "erstattet"
  | "abgelehnt";

export interface ReviewStatus {
  /** The chip's tone; `open` steps wear the brand face (ReviewChip). */
  tone: Tone;
  /** The medallion's tone. */
  medallion: Tone;
  /** The state in words, the chip's text. */
  label: string;
}

export const REVIEW_STATUS: Record<ReviewStep, ReviewStatus> = {
  eingegangen: { tone: "open", medallion: "open", label: "Eingegangen" },
  in_pruefung: { tone: "open", medallion: "open", label: "In Prüfung" },
  // Approved and on its way: the info blue, not yet the success green.
  geprueft: { tone: "info", medallion: "info", label: "Freigegeben" },
  erstattet: { tone: "success", medallion: "success", label: "Erstattet" },
  abgelehnt: { tone: "critical", medallion: "critical", label: "Abgelehnt" },
};

import type { Snippet } from "svelte";

/**
 * What an empty state asks its illustration to show: holding a Beleg,
 * searching, a fresh start, holding a check (a hand-off), and two faces for a
 * failure on our side (`hoppla`: the retry arrow; `gewitter`: a small bolt).
 * The keys are identifiers, never shown.
 */
export type EmptyStatePose = "beleg" | "suche" | "start" | "check" | "hoppla" | "gewitter";

/** The state an illustration draws: what the pose was derived from. */
export interface EmptyIllustrationState {
  /** `suche` on a no-results page, else the EmptyState's `pose`. */
  readonly pose: EmptyStatePose;
  readonly variant: "empty" | "no-results";
  readonly size: "page" | "inline";
}

/**
 * The picture of a first-use page: an EmptyState's `illustration` prop, or
 * the default an application sets once in the Aurora context
 * (`provideAurora({ emptyIllustration })`).
 */
export type EmptyIllustration = Snippet<[EmptyIllustrationState]>;

import type { Snippet } from "svelte";

/**
 * The pose keys of one application's illustration, from before the picture
 * became the application's own snippet. The keys are identifiers, never shown.
 * @deprecated since 0.6, remove in 0.7: use the `illustration` snippet; it draws whatever the application's picture needs.
 */
export type EmptyStatePose = "beleg" | "suche" | "start" | "check" | "hoppla" | "gewitter";

/** The state an illustration draws. */
export interface EmptyIllustrationState {
  /**
   * `suche` on a no-results page, else the EmptyState's `pose`.
   * @deprecated since 0.6, remove in 0.7: use `variant` and `size`, or pass the picture through the EmptyState's own `illustration`.
   */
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

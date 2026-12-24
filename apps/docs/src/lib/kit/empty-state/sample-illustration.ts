/**
 * A neutral sample illustration for the Handbook and the Atlas: a sheet in
 * one 1.5px stroke of the current colour, with one accent stroke per motif.
 * It stands in for the picture an application sets once at its root
 * (`provideAurora({ emptyIllustration })`), so the docs show the slot filled;
 * Aurora itself ships no illustration.
 *
 * The default picks its motif from the state (a search on a no-results page,
 * a fresh start otherwise); a state that needs another picture passes its own
 * through the EmptyState's `illustration` prop (`sampleIllustrationOf`).
 */
import { createRawSnippet } from "svelte";
import type { EmptyIllustrationState } from "@aurora/svelte/empty-state";

/** The sample's motifs: the accent drawn beside the sheet. */
export type SampleMotif = "start" | "document" | "search";

/** The accent per motif, drawn beside the sheet in the brand's text colour. */
const ACCENT: Record<SampleMotif, string> = {
  start: "M70 14v8M66 18h8M78 26v4M76 28h4",
  document: "M40 30h16M40 36h16M40 42h10",
  search: "M70 34a7 7 0 1 0 0.01 0M75 39l6 6",
};

/**
 * The sheet (36 to 60 across, 14 to 52 down) is the box's centre, so it stands
 * on the axis of the centred words under it; the accents lie to its side.
 */
const VIEW_BOX = "14 9 68 48";

/** The SVG markup for one motif; the same string on the server and in the browser. */
export function sampleIllustrationSvg(motif: SampleMotif): string {
  return (
    `<svg viewBox="${VIEW_BOX}" width="104" height="60" fill="none" stroke="currentColor"` +
    ` stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"` +
    ` data-sample-illustration data-motif="${motif}">` +
    `<path d="M36 14h16l8 8v30H36Z" vector-effect="non-scaling-stroke"/>` +
    `<path d="M52 14v8h8" vector-effect="non-scaling-stroke"/>` +
    `<path d="${ACCENT[motif]}" stroke="var(--primary-text)" vector-effect="non-scaling-stroke"/>` +
    `</svg>`
  );
}

/** One motif as the snippet an EmptyState's `illustration` prop takes. */
export function sampleIllustrationOf(motif: SampleMotif) {
  return createRawSnippet((_state: () => EmptyIllustrationState) => ({
    render: () => sampleIllustrationSvg(motif),
  }));
}

/** The default the Aurora context takes: the motif follows the state's variant. */
export const sampleIllustration = createRawSnippet(
  (state: () => EmptyIllustrationState) => ({
    render: () =>
      sampleIllustrationSvg(
        state().variant === "no-results" ? "search" : "start",
      ),
  }),
);

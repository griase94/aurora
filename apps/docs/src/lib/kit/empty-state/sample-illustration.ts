/**
 * A neutral sample illustration for the Handbook and the Atlas: a sheet in
 * one 1.5px stroke of the current colour, with one accent stroke per pose.
 * It stands in for the picture an application sets once at its root
 * (`provideAurora({ emptyIllustration })`), so the docs show the slot filled;
 * Aurora itself ships no illustration.
 */
import { createRawSnippet } from "svelte";
import type {
  EmptyIllustrationState,
  EmptyStatePose,
} from "@aurora/svelte/empty-state";

/** The accent per pose, drawn beside the sheet in the brand's text colour. */
const ACCENT: Record<EmptyStatePose, string> = {
  start: "M70 14v8M66 18h8M78 26v4M76 28h4",
  beleg: "M40 30h16M40 36h16M40 42h10",
  suche: "M70 34a7 7 0 1 0 0.01 0M75 39l6 6",
  check: "M42 36l5 5 11-11",
  hoppla: "M64 26a9 9 0 1 1-2 10M64 20v6h6",
  gewitter: "M72 22l-5 9h6l-5 9",
};

/** The SVG markup for one state; the same string on the server and in the browser. */
export function sampleIllustrationSvg(state: EmptyIllustrationState): string {
  return (
    `<svg viewBox="20 8 64 48" width="104" height="60" fill="none" stroke="currentColor"` +
    ` stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"` +
    ` data-sample-illustration data-pose="${state.pose}">` +
    `<path d="M36 14h16l8 8v30H36Z" vector-effect="non-scaling-stroke"/>` +
    `<path d="M52 14v8h8" vector-effect="non-scaling-stroke"/>` +
    `<path d="${ACCENT[state.pose]}" stroke="var(--primary-text)" vector-effect="non-scaling-stroke"/>` +
    `</svg>`
  );
}

/** The sample as the snippet EmptyState and the Aurora context take. */
export const sampleIllustration = createRawSnippet(
  (state: () => EmptyIllustrationState) => ({
    render: () => sampleIllustrationSvg(state()),
  }),
);

/**
 * How a smart field shows a problem the person has to fix. A comparison knob:
 * fields ship with `PROBLEM_LOOK`, and the `problemLook` prop exists to show
 * the options side by side (a docs page, a design review). Imported from the
 * unstable `@aurora/svelte/studio-looks` entry; it may change or go away in a
 * 0.x minor.
 *
 *  - `warn`: every problem the field finds is amber, the icon in the line;
 *    red only for the server's word.
 *  - `critical`: the field is red exactly when it tells assistive tech it is
 *    invalid, as every field control does with `aria-invalid`: the red edge,
 *    the icon in the field, a red sentence. A product rule that wants a
 *    problem shown at once on a value that is not invalid yet keeps the
 *    amber line until it is.
 */
export type ProblemLook = "warn" | "critical" | ProblemLookColour;

/** @deprecated Use `warn` for `amber` and `critical` for `red`. */
export type ProblemLookColour = "amber" | "red";

/**
 * The shipped problem look.
 * @default "critical"
 */
export const PROBLEM_LOOK: ProblemLook = "critical";

/**
 * The tone of a shown problem: `critical` (red edge, icon in the field) or
 * `warn` (amber edge, icon in the line). `ariaInvalid` is whether the field
 * marks itself invalid right now. An internal tone resolver, exported with
 * the looks so a comparison page can draw the same tone the field draws.
 */
export function problemTone(
  look: ProblemLook,
  ariaInvalid: boolean,
): "warn" | "critical" {
  if (look === "warn" || look === "amber") return "warn";
  return ariaInvalid ? "critical" : "warn";
}

/**
 * The lead words of a chip row ("Did you mean") under a field that shows a
 * problem in red (a bare day "15" left: nothing can be posted, and the line
 * offers the way out).
 *
 *  - `ink`: the red edge and the icon in the field carry the problem; the chip
 *    row reads as the way out.
 *  - `critical`: the lead words take the critical text colour; the chip stays
 *    neutral.
 *
 * An ancestor's `data-sugg-lead="ink" | "critical"` overrides it, so a docs
 * page can show both on real fields.
 */
export type SuggLeadOnInvalid = "ink" | "critical";
/**
 * The shipped lead-word look.
 * @default "ink"
 */
export const SUGG_LEAD_ON_INVALID: SuggLeadOnInvalid = "ink";

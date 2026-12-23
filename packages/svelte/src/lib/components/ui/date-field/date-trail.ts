/**
 * Where the smart date's status sits beside its calendar, so flipping
 * `DATE_ENGINE` changes behaviour, not anatomy. A comparison knob: the
 * `statusAt` prop of the smart date exists to show the options side by side
 * (a docs page, a design review). Imported from the unstable
 * `@aurora/svelte/studio-looks` entry; it may change or go away in a 0.x
 * minor.
 *
 *  - `edge`: the status is the trailing edge, its slot always reserved; the
 *    calendar sits inside it.
 *  - `inside`: the calendar keeps the trailing edge; the status sits just
 *    inside it, where the mask draws its alert, and takes no room while it
 *    shows nothing.
 *  - `badge`: the calendar keeps the edge; the status rides small on the
 *    glyph's corner.
 *
 * A paired date in a half column (narrower than 11rem) always uses the badge,
 * so the date keeps its 92 px of text.
 */
export type DateStatusAt = "edge" | "inside" | "badge";

/**
 * The shipped status place of the smart date.
 * @default "inside"
 */
export const DATE_STATUS_AT: DateStatusAt = "inside";

/**
 * A stored date (a prefill, an edit form) wears no check until the person
 * edits it, and one outside the plausible window is not asked about. `true`
 * restores the quiet check at rest and the question.
 */
export const DATE_SEEDED_CHECK = false;

/** Below this width a paired date's status rides on the calendar (rem → px at 16). */
export const PAIR_BADGE_BELOW_PX = 176;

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
 *  - `badge`: one place for both. While the status shows it stands where the
 *    calendar's glyph does; the glyph is back under a pointer, with the
 *    keyboard's focus and while the calendar is open, and a check gives way to
 *    it once the field is left. The button stays what it is.
 *
 * A paired date in a half column (narrower than 11rem) always uses `badge`,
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

/** Below this width a paired date's status takes the calendar glyph's place (rem → px at 16). */
export const PAIR_BADGE_BELOW_PX = 176;

/**
 * Where the calendar of the large date (`size="hero"`) stands. `start`: before
 * the figure, as the sign stands before an amount beside it. `end`: at the edge
 * where every other date field has it, for a form whose large date stands above
 * plain ones.
 */
export type HeroCalendarAt = "start" | "end";

/** The shipped side of the large date's calendar. */
export const HERO_CALENDAR_AT: HeroCalendarAt = "start";

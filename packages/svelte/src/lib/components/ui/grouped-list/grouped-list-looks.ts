/**
 * How the heads of a GroupedList look. A comparison knob: lists ship with
 * `GROUPED_LIST_HEAD`, and the `head` prop exists to show the options side by
 * side (a docs page, a design review). Imported from the unstable
 * `@aurora/svelte/studio-looks` entry; it may change or go away in a 0.x minor.
 *
 *  - `caps`: a quiet line of capitals; it gets an edge while it is pinned.
 *  - `tint`: a rounded tinted band, set in from the list's edge.
 *  - `pill`: the title in a floating pill, each group's rows in a card under it.
 *  - `card`: every group is a card, and the head is its top.
 */
export type GroupedListHead = "caps" | "tint" | "pill" | "card";

/**
 * The shipped head.
 * @default "card"
 */
export const GROUPED_LIST_HEAD: GroupedListHead = "card";

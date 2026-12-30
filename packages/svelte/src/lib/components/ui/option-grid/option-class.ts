/**
 * Internal class helper: OptionGrid wears it; no entry exports it.
 *
 * The grid the options stand in. The pair answers to the grid's own width,
 * not to the window's: two columns from 22.5rem on, one below, never three.
 * It is a track formula and no container query on purpose: a size container
 * has no width of its own, so in a parent that shrinks to its content (a
 * popover, an inline block) it would collapse to nothing.
 */
export const OPTION_PAIRS =
  "grid gap-2 grid-cols-[repeat(auto-fill,minmax(min(100%,max(11rem,calc((100%-0.5rem)/2))),1fr))]";

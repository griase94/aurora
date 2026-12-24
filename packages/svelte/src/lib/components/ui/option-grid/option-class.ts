/**
 * Internal class helper: OptionGrid wears it; no entry exports it.
 *
 * The static classes of one OptionGrid option row.
 *
 * An option row is in the flat FIELD family: 44px on
 * every viewport, no md step-down, because it stands among form fields (the
 * RejectDialog textarea under it). `min-h-11`, not `h-11`: a label that wraps
 * to two lines grows the row.
 *
 * It lives in a component-free module on purpose: importing a class
 * string must cost a string, not a component.
 */
export const OPTION_CLASS =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-control border border-field-edge bg-card px-3 py-2 transition-colors duration-(--dur-fast)";

/**
 * The grid the options stand in. The pair answers to the grid's own width,
 * not to the window's: two columns from 22.5rem on, one below, never three.
 * It is a track formula and no container query on purpose: a size container
 * has no width of its own, so in a parent that shrinks to its content (a
 * popover, an inline block) it would collapse to nothing.
 */
export const OPTION_PAIRS =
  "grid gap-2 grid-cols-[repeat(auto-fill,minmax(min(100%,max(11rem,calc((100%-0.5rem)/2))),1fr))]";

/**
 * A long word breaks inside its option, at a syllable where the page has a
 * language. Safari does not read `hyphenate-limit-chars`: its own pair keeps
 * short words whole there.
 */
export const OPTION_TEXT =
  "min-w-0 hyphens-auto [hyphenate-limit-chars:12_5_5] [-webkit-hyphenate-limit-before:5] [-webkit-hyphenate-limit-after:5] [overflow-wrap:anywhere]";

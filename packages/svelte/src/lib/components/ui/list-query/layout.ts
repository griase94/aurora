/**
 * The container scale of the list family (list query, list toolbar, filter
 * chips, entity rows, pagination, selection bar, sticky action bar, tabs,
 * toggle pill, multiselect chip).
 *
 * C-RESP-1: the family answers to the width of the box it sits in, never to
 * the window. A threshold is a Tailwind container variant written as a
 * literal (`@[34rem]:`, `@max-[34rem]/pg:`) or a CSS `@container (width …)`
 * condition. Tailwind reads class names as text, so nothing imports this file
 * at runtime; the guard in `src/guards/list-family/thresholds.test.ts` reads
 * it and fails on a threshold that is not on the scale.
 *
 * Two kinds of threshold, both in rem (they follow the text size):
 *
 *  - a band, shared by every container of the family, so a screen changes
 *    shape at the same widths whichever part of it you look at;
 *  - a component-local threshold, where one part of the family changes shape
 *    for a reason of its own that no band names.
 *
 * Which element is a container: the root of a part that lays out its own
 * children by its own width, and that part's width is set from outside it: a
 * block or a flex item that fills the row (`w-full`, `flex-1 min-w-0`), never
 * a box that takes its width from its content. An element with
 * `container-type: inline-size` (what `@container` sets) is sized as if it had
 * no content, because the browser may not look inside it to measure it. A
 * shrink-to-fit element (`inline-flex`, `w-fit`, a flex item without a flex
 * basis, a grid item in an `auto` track, a float, an absolutely positioned box
 * without both insets) that is also a container collapses to zero width, and
 * everything in it disappears or stacks one letter wide. So the family's
 * containers are:
 *
 *  - the query row (`@container/qr`), its search field (`@container/sf`), the
 *    view tabs (`@container/vt`) and the continuation footer (`@container/pg`),
 *    the sheet footer (`@container/sheet-foot`) and the date and money facet
 *    bodies: block-level boxes that fill their parent;
 *  - the entity list's column head and each entity row: full-width rows of
 *    their list;
 *  - the selection bar (`@container/sel`), inline or inside its dock: its root
 *    fills its parent, also as a flex item.
 *
 * A part that needs to react to a width it cannot be a container for (its own
 * root is shrink-to-fit) asks the nearest container above it, by name
 * (`@max-[34rem]/pg:`), or wraps its content in a full-width element that is
 * one.
 */

/**
 * A band: the container width, in rem, at which a part of the family may
 * change shape. What changes is the part's own business; the width is not.
 */
export const LIST_BANDS = {
  /** A phone-width box. */
  tiny: 20,
  /**
   * A narrow pane or a phone held wide. 34, because a list behind an app
   * frame's rail on a small tablet is about 37rem wide, in a card about 35,
   * and every phone held upright stays below.
   */
  compact: 34,
  /** A page region of a desktop window. */
  regular: 64,
  /** A page region with a rail beside it. */
  rail: 100,
} as const;

/**
 * Component-local thresholds, in rem: a part that changes shape at a width no
 * band names (a small field, a pager, a facet body, a query row).
 */
export const LIST_LOCAL = {
  small: 18,
  medium: 30,
  large: 45,
  row: 60,
} as const;

/** Every threshold of the scale, in rem, smallest first. */
export const LIST_SCALE_REM: readonly number[] = Object.freeze(
  [...Object.values(LIST_BANDS), ...Object.values(LIST_LOCAL)].sort(
    (a, b) => a - b,
  ),
);

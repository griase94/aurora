/**
 * What ListHead reads from a list's bulk selection.
 *
 * ListHead docks a selection bar while the mode is on, and on a phone its
 * own title bar becomes the selection head: „✕ · n ausgewählt · ☑ Alle
 * offenen". That head is generic, so its fields are core: the count, the
 * optional sum, the „all" box and the way out. The bar itself (what a
 * selection DOES: book, remind, exempt) is the app's, passed to ListHead as
 * `selectionBar`, and receives the whole selection object; the reference app's is
 * a member bulk bar.
 */
export interface ListHeadSelection {
  /** How many rows the commit would actually act on. */
  count: number;
  /** What the selected rows add up to, in cents; absent: the count stands alone. */
  sumCents?: number;
  /** The „all" box's words: „Alle offenen (2026)", or „Alle 375 Treffer" on a query list. */
  allOpenLabel: string;
  /** Whether the „all" box is ticked; the page flips it in `onToggleAllOpen`. */
  allOpenChecked: boolean;
  /** The box is mixed; by default whenever rows are picked and it is not checked. */
  allOpenIndeterminate?: boolean;
  allOpenDisabled?: boolean;
  onToggleAllOpen: () => void;
  /** Leave the mode. */
  onExit: () => void;
}

/**
 * The „all" box's mixed default: some rows are picked, not all. One helper
 * for the bar's box and the phone head's in ListHead, so the two never
 * disagree.
 */
export function allOpenMixed(
  p: Pick<
    ListHeadSelection,
    "count" | "allOpenChecked" | "allOpenIndeterminate"
  >,
): boolean {
  return p.allOpenIndeterminate ?? (p.count > 0 && !p.allOpenChecked);
}

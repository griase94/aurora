/**
 * The owner's open picks for the list query layer, each in ONE place. Every option is built and live; the
 * constant below is the shipped default, which is the recommended option until
 * the owner picks; a pick is a one-line change here.
 *
 * Components read these as prop defaults, so the Handbuch can
 * show every option side by side by passing the prop; product code never
 * passes them.
 */

/**
 * Filter row anatomy.
 * - `A` „Ein Filter-Knopf“: search plus one `Filter (n)` button that opens
 *   every facet; active filters as removable chips in a band below.
 * - `B` „Facetten in der Zeile“: search plus the preset's 2–4 primary facets as
 *   value-showing triggers and `+ Filter`; the trigger is its own chip.
 * - `C` „Suchfeld mit Tokens“: active filters live as tokens inside the search
 *   field; Backspace removes the last; a „Filter“ button stays.
 */
export type FilterRowAnatomy = "A" | "B" | "C";
export const FILTER_ROW: FilterRowAnatomy = "B";

/**
 * How an active facet trigger looks.
 * - `a` pink fill (the selected filter pill);
 * - `b` the brand tint with a Rose Ink label (the active-nav family);
 * - `c` Lilac Mist with an ink-900 label.
 */
export type TriggerTone = "a" | "b" | "c";
export const TRIGGER_TONE: TriggerTone = "b";

/**
 * How a match is marked in a row.
 * - `A` weight 600 and ink-900, no tint;
 * - `B` the selection indigo through the one tint formula, plus 600;
 * - `C` a 2px Rose Ink underline.
 */
export type MatchMark = "A" | "B" | "C";
export const MATCH_MARK: MatchMark = "B";

/**
 * The line under the filters. The owner picked A (2026-11-02).
 * - `A` count only („37 von 1.482“);
 * - `B` count plus the filtered sum on the money ruler;
 * - `C` the count as a trailing figure inside the search field, no line.
 */
export type ResultLineForm = "A" | "B" | "C";
export const RESULT_LINE: ResultLineForm = "A";

/**
 * How a long list continues past its first rows. The client matcher and
 * the SQL runner page by it too, so the constant lives with the paging engine
 * (`$lib/engines/query/paging.ts`), the one place the server can read it
 * without importing the kit; it is re-exported here with the other picks.
 */
export { CONTINUATION, type ContinuationForm } from "../../../engines/query/paging.js";

/**
 * How list-continuation A's „Einträge pro Seite“ looks (open for the owner).
 * - `segmented`: the sizes side by side in a small segmented track
 *   („25 · 50 · 100“), one press, every choice in view (recommended);
 * - `select`: a compact dropdown („50 ▾“), the data-table convention, the
 *   quietest footprint.
 */
export type PageSizeSetter = "segmented" | "select";
export const PAGE_SIZE_SETTER: PageSizeSetter = "segmented";

/**
 * The words on list-continuation A's append button.
 * - `count`: „Weitere 50 anzeigen“, the number it adds, as B says it
 *   (recommended: the press says what it does, and the last one „Weitere
 *   7 anzeigen“);
 * - `plain`: „Mehr anzeigen“.
 */
export type MoreLabel = "count" | "plain";
export const MORE_LABEL: MoreLabel = "count";

/**
 * How a single quick row's „Alle“ looks while it is on (nothing
 * narrows). Its radio stays `aria-checked` in every option.
 * - `a` at rest, like any unpicked chip: no lit chip means „nothing
 *   narrows“, as on a multiple row; pink stays a real pick;
 * - `b` pink, the shared selected look of every pick: a single row always
 *   shows its current value, as an inbox row lights its default ("Open")
 *   (recommended since the tf2 finish review);
 * - `c` the ink ring: checked, but quieter than a pick.
 */
export type AllChipLook = "a" | "b" | "c";
export const QUICK_ALL: AllChipLook = "b";

/**
 * TF2-quick-phone, how a quick row's chips sit on a phone (below md), where
 * „Beitrag 2026 · Alle · Unbezahlt 2.002 · Überfällig 2.002 · …“ is wider
 * than the screen.
 * - `scroll` (main): one scrolling line beside the label, a fade at the edge
 *   (the fade cut „Überfällig 1.0“ mid-numeral);
 * - `legend`: the label on a short line of its own above one scrolling
 *   line, so the chips start at the content edge and the first three stand
 *   whole at 390;
 * - `wrap`: the label on its own line and the chips wrapping under it:
 *   every chip whole, nothing behind a fade, one 44px line more.
 */
export type QuickPhone = "scroll" | "legend" | "wrap";
export const QUICK_PHONE: QuickPhone = "legend";

/** row-layout's option as FilterChips' `selectedLook`. */
export function allChipSelectedLook(
  look: AllChipLook,
): "rest" | "pink" | "quiet" {
  return look === "a" ? "rest" : look === "b" ? "pink" : "quiet";
}

/**
 * Where saved views live on a list.
 * - `A` a menu „Ansichten ▾“;
 * - `B` tabs above the query row;
 * - `C` the views as the first chip row.
 */
export type ViewPlacement = "A" | "B" | "C";
export const VIEW_PLACEMENT: ViewPlacement = "B";

/**
 * Who sees a saved view (product: it decides whether the app adds a
 * `saved_views` table). The component only offers the choice; the page's
 * store decides where a view is kept.
 * - `a` only this browser;
 * - `b` everyone with admin access;
 * - `c` personal by default, „Für alle speichern“ to share.
 */
export type ViewSharing = "a" | "b" | "c";
export const VIEW_SHARING: ViewSharing = "b";

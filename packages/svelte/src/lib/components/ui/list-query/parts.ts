/**
 * The query layer's components that `ListHead` draws for a list with a
 * `query`, handed in by the page (`query.parts`) instead of imported by
 * ListHead itself.
 *
 * ListHead serves every list in the app; most of them have no query yet. A
 * static import there put the whole layer (the query row, its search field
 * and suggestions, the facet popovers, the phone sheet, the rail) on every
 * list page, about 116 KiB of JavaScript nobody used. Handing
 * the components in keeps the layer in the chunks of the pages that query,
 * and still renders on the server: a dynamic `import()` would have shown
 * the row only after hydration, a jump on every load.
 */
import QueryRow from "./QueryRow.svelte";
import SearchField from "./SearchField.svelte";
import FacetRail from "./FacetRail.svelte";
import SelectAllMatching from "./SelectAllMatching.svelte";

/**
 * The parts by name, each the component itself. Spelled out rather than
 * inferred from the object: an inferred type would name the compiled
 * components' internal types, which the package's declarations cannot
 * (svelte-package).
 */
export interface ListQueryParts {
  readonly QueryRow: typeof QueryRow;
  readonly SearchField: typeof SearchField;
  readonly FacetRail: typeof FacetRail;
  readonly SelectAllMatching: typeof SelectAllMatching;
}

export const LIST_QUERY_PARTS: ListQueryParts = {
  QueryRow,
  SearchField,
  FacetRail,
  SelectAllMatching,
};

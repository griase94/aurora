import type { ComponentProps } from "svelte";
/**
 * Aurora list query: search and filtering for lists, core layer.
 *
 * The model (types, URL codec, token recognisers, fold, matcher, tier,
 * labels, suggestions, date presets) and the controller, then the components
 * built on them. Domain-free: presets live in the app that uses the list query.
 */
export * from "../../../engines/query/types.js";
export * from "../../../engines/query/fold.js";
export * from "../../../engines/query/tokens.js";
export * from "../../../engines/query/codec.js";
export * from "../../../engines/query/paging.js";
export * from "./tier.js";
export * from "../../../engines/query/matcher.js";
export * from "./highlight.js";
export * from "./controller.js";
export type {
  ReadonlySearchParams,
  ReadonlyURL,
} from "../_shared/readonly-url.js";
export * from "./labels.js";
export * from "./list-format.js";
export { useListFormat } from "./use-list-format.js";
export {
  nounForms,
  type LegacyNoun,
  type ListNoun,
  type NounForms,
} from "./messages.js";
export * from "./suggest.js";
export * from "./date-presets.js";
export * from "./prefs.js";
export * from "./knobs.js";
export * from "./row-model.js";
export * from "./facet-body.js";
export * from "../../../engines/query/columns.js";

export { default as QueryRow, type QueryRowProps } from "./QueryRow.svelte";
export { default as SearchField, type SearchFieldProps } from "./SearchField.svelte";
export { default as FacetTrigger, type FacetTriggerProps } from "./FacetTrigger.svelte";
export { default as FacetPopover, type FacetPopoverProps } from "./FacetPopover.svelte";
export { default as FacetMenu, type FacetMenuProps } from "./FacetMenu.svelte";
import FacetBody from "./FacetBody.svelte";
export { FacetBody };
export type FacetBodyProps = ComponentProps<typeof FacetBody>;
export { default as FilterSheet, type FilterSheetProps } from "./FilterSheet.svelte";
export { default as FacetRail, type FacetRailProps } from "./FacetRail.svelte";
export { default as ActiveFilters, type ActiveFiltersProps } from "./ActiveFilters.svelte";
export { default as ViewTabs, type ViewTabsProps } from "./ViewTabs.svelte";
export { default as ResultLine, type ResultLineProps } from "./ResultLine.svelte";
export { default as NoResults, type NoResultsProps } from "./NoResults.svelte";
export { default as Highlight, type HighlightProps } from "./Highlight.svelte";
export { default as MatchNote, type MatchNoteProps } from "./MatchNote.svelte";
export { default as ListContinuation, type ListContinuationProps } from "./ListContinuation.svelte";
export { default as SelectAllMatching, type SelectAllMatchingProps } from "./SelectAllMatching.svelte";
export * from "./parts.js";
export * from "./server-list.js";
// Loading a list page's JSON from the client: a signed-out answer turns into
// the sign-in link instead of a parse error.
export { fetchJsonOrSignIn, SignedOutError, signInHref } from "./fetch-json.js";
// The "/" shortcut's target: the list's search field.
export { focusListSearch } from "./focus-search.js";

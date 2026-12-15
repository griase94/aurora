/**
 * The list family: every word of the list machinery (the query row, facets,
 * the filter sheet, saved views, the result line, continuation and paging,
 * no-results, the list head) plus FilterChips and EmptyState's reset.
 * English defaults; packs come through AuroraContext.
 *
 * Sentences that hold a value are functions, so each pack builds its own
 * word order. A function with more than one value takes them as one object
 * of named arguments (`moreLoaded({ n, count, noun, where })`), so a pack
 * cannot swap two strings. Counts arrive twice: `n` (the number, for the
 * pack's plural rules) and `count` (formatted in the locale); nouns arrive
 * in all their plural forms (`NounForms`), and the pack picks one with
 * `plural()`.
 */
import { defineFamily } from "../../../locales/types.js";
import { plural, type PluralCategory } from "../../../locales/plural.js";
import type { DatePresetId } from "../../../engines/query/types.js";

/**
 * A noun in every plural form its language has: `{ one: "member", other:
 * "members" }` in English; Polish adds `few` and `many`, Arabic `zero` and
 * `two`. A pack picks the form for a count with `plural(locale, n, noun)`.
 */
export type NounForms = { other: string } & Partial<
  Record<Exclude<PluralCategory, "other">, string>
>;

/**
 * The two-form noun of earlier versions (`many` is the plural).
 * @deprecated since 0.1, remove in 0.2: use `NounForms` (`many` becomes `other`).
 */
export interface LegacyNoun {
  one: string;
  many: string;
  other?: undefined;
}

/** What a list names its rows by: `NounForms`, or the deprecated two forms. */
export type ListNoun = NounForms | LegacyNoun;

/** `noun` in all its forms; a legacy `{ one, many }` maps `many` to `other`. */
export function nounForms(noun: ListNoun): NounForms {
  return noun.other !== undefined
    ? (noun as NounForms)
    : { one: noun.one, other: (noun as LegacyNoun).many };
}

export interface ListMessages {
  // EmptyState
  /** EmptyState's reset button in its no-results variant. */
  resetFilters: string;
  /** EmptyState's heading in its no-results variant when it names none. */
  nothingFound: string;

  // FilterChips
  /** FilterChips' line when no filter is set. */
  noFilters: string;
  /** FilterChips' button that clears every filter. */
  resetAll: string;

  // ListContinuation (paging, appending, the end line)
  /** "1–25 of 118": a part of the whole, both already formatted. */
  ofTotal: (a: { part: string; total: string }) => string;
  /** The page bar's name. */
  pages: string;
  /**
   * The position the narrow bar shows, "Page 4 of 15" or "Pages 4–6 of 15",
   * in three runs [before, the range, after] like Pagination's `range`, so a
   * language can order the words around the number. `range` and `total` come
   * formatted in the context's locale (`range` through `formatRange`); `run`
   * is true when more than one page is on screen. The component sets the
   * range in its own direction-isolated run.
   */
  pagePosition: (a: {
    run: boolean;
    range: string;
    total: string;
  }) => readonly [string, string, string];
  /** @deprecated since 0.1, remove in 0.2: use `pagePosition`. */
  pageWord: (run: boolean) => string;
  /** A page link's name. */
  page: (n: number) => string;
  previous: string;
  next: string;
  /** The rows of a list that names no noun of its own. */
  entries: NounForms;
  /** "37 members": a count and the list's noun in the form the count needs. */
  countNoun: (a: { n: number; count: string; noun: NounForms }) => string;
  /** The page-size setter's label, and its short form on a narrow bar. */
  perPage: string;
  perPageShort: string;
  /** The append button without a count, and with the next step's count. */
  showMore: string;
  showMoreCount: (count: string) => string;
  /** Said after an append: "25 more entries loaded, 26–50 of 118." */
  moreLoaded: (a: { n: number; count: string; noun: NounForms; where: string }) => string;
  /** Said after a page link: "Page 5 of 30, 101–125 of 745." */
  pageShown: (a: { page: string; pages: string; range: string }) => string;
  /** The end line: "All 118 entries shown." (`noun` absent when the list names none). */
  allShown: (a: { n: number; total: string; noun?: NounForms }) => string;

  // ViewTabs (saved views)
  /** The home tab when the list names none. */
  viewHome: string;
  /** What the strip says is active when no tab is. */
  viewNone: string;
  /** The tablist's and the picker's name. */
  viewsLabel: string;
  /** Before the active view's name on the picker pill: "View:". */
  viewPrefix: string;
  /** A shared view's tab: "Open · for everyone". */
  viewShared: (label: string) => string;
  /** The shared mark's name. */
  viewForEveryone: string;
  /** "“Open” changed", split around the name: [before, after]. */
  viewChanged: readonly [string, string];
  /** The narrow strip's short word for a changed view. */
  viewChangedShort: string;
  /** The narrow strip's menu button and dialog names. */
  viewChangedMenu: (label: string) => string;
  viewChangedDialog: (label: string) => string;
  /** The save form. */
  viewSaveTitle: string;
  viewName: string;
  viewNamePlaceholder: string;
  viewNameMissing: string;
  viewWhoSees: string;
  viewOnlyMe: string;
  viewAdmins: string;
  viewSharedNote: string;
  viewLocalNote: string;
  viewSave: string;
  /** The add button: its label (as a new view, or a view) and its name. */
  viewAdd: (asNew: boolean) => string;
  viewAddName: (asNew: boolean) => string;
  /** The changed-view offers. */
  viewSaveChanges: string;
  viewSaveAsNewMenu: string;
  viewDiscard: string;
  viewDiscardChanges: string;
  /** Deleting a view: the button's name, the confirm step (short, long), the word. */
  viewDeleteName: (label: string) => string;
  viewDeleteShort: string;
  viewDeleteLong: (label: string) => string;
  viewDelete: string;
  /** Said when the delete asks for a second press. */
  viewDeleteSaid: (label: string) => string;

  // Shared words of the list machinery
  /** The filter button's word, the FacetMenu's default label, the chip of a summary. */
  filter: string;
  /** The heading and name of a set of filters (the rail, the menu's list, the sheet, FilterChips' row). */
  filters: string;
  /** The filter button with its count: "Filter (3)", or the word alone at 0. */
  filterButton: (n: number) => string;
  /** A filter button's accessible name with its count: "Filter, 2 active". */
  filterActive: (a: { label: string; n: number }) => string;
  /** The add-a-filter pill. */
  addFilter: string;
  /** The "no pick" chip of a single-choice facet, and an unset facet's value. */
  all: string;
  /** A flag facet's value in the menu. */
  flagOn: string;
  reset: string;
  cancel: string;
  edit: string;
  clearSearch: string;
  /** The chip band's name, and the hidden lead before a summary line ("Active filters:"). */
  activeFilters: string;
  activeFiltersPrefix: string;
  /** The hidden lead before the facts the desktop line folds ("Also filtered:"). */
  alsoFilteredPrefix: string;
  /** "Status: Open": a label and its value. */
  labelled: (a: { label: string; value: string }) => string;
  /** The search term's chip: its label and the term in the pack's quotes. */
  search: string;
  quoted: (text: string) => string;
  /** "37 results", "No results" (`count` is `n`, formatted). */
  hits: (a: { n: number; count: string }) => string;
  /** Open ranges: "from 1 Oct 2026", "up to 100.00". */
  rangeFrom: (value: string) => string;
  rangeTo: (value: string) => string;
  /** A quarter and a half year by name. */
  quarter: (a: { q: number; year: number }) => string;
  halfYear: (a: { h: number; year: number }) => string;
  /** A facet's search field's name: "Search Category". */
  searchWithin: (what: string) => string;
  /** The list's search field's name: "Search members". */
  searchList: (noun: NounForms) => string;
  /** "Remove Status filter". */
  removeFilter: (label: string) => string;
  /** The link that offers another year: "See 2 results in 2025" (`hits` is {@link hits}). */
  seeHitsIn: (a: { hits: string; year: number }) => string;

  // Facets
  /** The date presets' names (the year preset shows the year itself; this is its fallback). */
  datePresets: Readonly<Record<DatePresetId, string>>;
  /** The preset chips' name, the month chips' name. */
  pickPeriod: (facet: string) => string;
  monthsOf: (a: { facet: string; year: number }) => string;
  /** The ends of a range, and a date end's name ("Submitted from"). */
  from: string;
  to: string;
  fromOf: (facet: string) => string;
  toOf: (facet: string) => string;
  /** A date range whose end lies before its start. */
  dateReversed: string;
  /** An amount field holding no amount; `example` is formatted in the locale ("12.50"). */
  notAnAmount: (example: string) => string;
  /** An amount range whose top is below its bottom. */
  amountReversed: string;
  /** An empty end of an amount range. */
  anyAmount: string;
  /** EntityFacet: the group titles, the empty notes, the field. */
  inThisList: string;
  recentlyPicked: string;
  noMatchFor: (query: string) => string;
  typeAName: string;
  searchFacet: (facet: string) => string;
  namePlaceholder: string;
  /** EnumFacet's long-list search: placeholder and empty line. */
  searchFacetPlaceholder: (facet: string) => string;
  nothingMatches: (query: string) => string;
  /** FacetBody: the line while a body loads, the facet's reset. */
  loadingFacet: (facet: string) => string;
  resetFacet: (facet: string) => string;
  /** FacetMenu: back from a facet, the empty list. */
  backToFilters: string;
  allFiltersShown: string;
  /** FacetTrigger's accessible names. */
  changeFilter: (statement: string) => string;
  setFilter: (label: string) => string;

  // FilterSheet
  sheetDescription: string;
  allFilters: string;
  countingHits: string;
  show: string;
  /** "Show 37 results", in three runs: [lead, the noun a narrow foot drops, tail]. */
  showHits: (a: { n: number; count: string }) => readonly [string, string, string];

  // Search
  /** The search field's placeholder, and after tokens. */
  searchPlaceholder: string;
  searchMorePlaceholder: string;
  /** The field's title and its hidden hint ("Searches names, e-mail."). */
  searchesIn: (fields: string) => string;
  searchesInSentence: (fields: string) => string;
  arrowToSuggestions: string;
  suggestionsLabel: string;
  /** Said when the suggestions open: "3 suggestions". */
  suggestionCount: (a: { n: number; count: string }) => string;
  /** The see-all row: "Searching for “anna”…", "12 results for “anna”". */
  searchingFor: (query: string) => string;
  forQuery: (query: string) => string;
  showInList: string;
  /** The suggestions' hints, and an exact amount's label. */
  suggestOpen: string;
  suggestAsFilter: string;
  amountSuggestion: (a: { facet: string; range: string; exact: boolean }) => string;
  /** Why typed words do not search (the ResultLine's quiet line). */
  onlySymbols: string;
  minChars: (n: number) => string;
  notSearched: (raw: string) => string;
  amountPressEnter: (raw: string) => string;
  amountPickIt: (raw: string) => string;
  /** A row that matched in a field it does not show: "Match in E-mail:". */
  matchIn: (field: string) => string;

  // ResultLine and NoResults
  notUpdated: string;
  lastState: string;
  offlineSaid: string;
  offline: string;
  retry: string;
  /** The hidden name of a sum without a label, and the "of which" before a filtered sum's label. */
  sumPrefix: string;
  partOf: string;
  income: string;
  expenses: string;
  nothingFoundFor: (query: string) => string;
  notThisYear: (year: number) => string;
  searchFindsNothing: string;
  checkSpelling: string;
  /** `noun` is the list's noun, in all its forms. */
  noneMatchSearchAndFilters: (noun: NounForms) => string;
  noneMatchFilters: (noun: NounForms) => string;
  resetEverything: string;
  resetAllFilters: string;
  withoutSearch: (hits: string) => string;
  withoutFacet: (a: { facet: string; hits: string }) => string;
  /** The offers' list name. */
  broaden: string;

  // Selection (SelectAllMatching, ListHead)
  allHitsSelected: (scope?: string) => string;
  visibleSelected: (a: { n: number; count: string; noun: NounForms }) => string;
  selectionCleared: string;
  selectedOf: (a: { n: number; count: string; noun: NounForms }) => string;
  clearSelection: string;
  selectAllHits: (a: { n: number; count: string }) => string;
  allHits: (a: { n: number; count: string }) => string;
  /** The selection bar's count: "8 selected", and the hidden word before its sum. */
  selectedCount: (count: string) => string;
  together: string;
  endSelection: string;

  // ListHead, toolbar
  moreActions: (title: string) => string;
  moreActionsDescription: string;
  /** The ⋯ menu's name on a head without a title: no sentence, no period. */
  moreActionsUntitled: string;
  /** Hidden after the phone's state line: "– edit filters". */
  editFiltersSuffix: string;
  /** SortButton: the order's words, the pill's lead and its word without a value. */
  ascending: string;
  descending: string;
  sortedPrefix: string;
  sort: string;
}

export const listMessagesEn: ListMessages = {
  resetFilters: "Reset filters",
  nothingFound: "Nothing found",
  noFilters: "No filters active",
  resetAll: "Reset all",
  ofTotal: ({ part, total }) => `${part} of ${total}`,
  pages: "Pages",
  pagePosition: ({ run, range, total }) => [
    run ? "Pages\u00a0" : "Page\u00a0",
    range,
    ` of ${total}`,
  ],
  pageWord: (run) => (run ? "Pages" : "Page"),
  page: (n) => `Page ${n}`,
  previous: "Previous",
  next: "Next",
  entries: { one: "entry", other: "entries" },
  countNoun: ({ n, count, noun }) => `${count} ${plural("en", n, noun)}`,
  perPage: "Entries per page",
  perPageShort: "Per page",
  showMore: "Show more",
  showMoreCount: (count) => `Show ${count} more`,
  moreLoaded: ({ n, count, noun, where }) =>
    `${count} more ${plural("en", n, noun)} loaded, ${where}.`,
  pageShown: ({ page, pages, range }) => `Page ${page} of ${pages}, ${range}.`,
  allShown: ({ n, total, noun }) => {
    const w = noun ? ` ${plural("en", n, noun)}` : "";
    return plural("en", n, { one: `${total}${w} shown.`, other: `All ${total}${w} shown.` });
  },
  viewHome: "All",
  viewNone: "none",
  viewsLabel: "Views",
  viewPrefix: "View:",
  viewShared: (label) => `${label} · for everyone`,
  viewForEveryone: "for everyone",
  viewChanged: ["“", "” changed"],
  viewChangedShort: "changed",
  viewChangedMenu: (label) => `View “${label}” changed: save or discard`,
  viewChangedDialog: (label) => `View “${label}” changed`,
  viewSaveTitle: "Save view",
  viewName: "Name",
  viewNamePlaceholder: "e.g. Open in 2026",
  viewNameMissing: "Give the view a name.",
  viewWhoSees: "Who sees it?",
  viewOnlyMe: "Only me, in this browser",
  viewAdmins: "Everyone with admin access",
  viewSharedNote: "Everyone with admin access sees this view.",
  viewLocalNote: "Saved in this browser only.",
  viewSave: "Save",
  viewAdd: (asNew) => (asNew ? "As a new view" : "View"),
  viewAddName: (asNew) => (asNew ? "Save as a new view" : "Save a new view"),
  viewSaveChanges: "Save changes",
  viewSaveAsNewMenu: "Save as a new view…",
  viewDiscard: "Discard",
  viewDiscardChanges: "Discard changes",
  viewDeleteName: (label) => `Delete view “${label}”`,
  viewDeleteShort: "Delete?",
  viewDeleteLong: (label) => `Delete “${label}”?`,
  viewDelete: "Delete",
  viewDeleteSaid: (label) => `Delete “${label}”? Press again to delete the view.`,
  filter: "Filter",
  filters: "Filters",
  filterButton: (n) => (n > 0 ? `Filter (${n})` : "Filter"),
  filterActive: ({ label, n }) => `${label}, ${n} active`,
  addFilter: "Add filter",
  all: "All",
  flagOn: "on",
  reset: "Reset",
  cancel: "Cancel",
  edit: "Edit",
  clearSearch: "Clear search",
  activeFilters: "Active filters",
  activeFiltersPrefix: "Active filters:",
  alsoFilteredPrefix: "Also filtered:",
  labelled: ({ label, value }) => `${label}: ${value}`,
  search: "Search",
  quoted: (text) => `“${text}”`,
  hits: ({ n, count }) =>
    n === 0 ? "No results" : plural("en", n, { one: `${count} result`, other: `${count} results` }),
  rangeFrom: (value) => `from ${value}`,
  rangeTo: (value) => `up to ${value}`,
  quarter: ({ q, year }) => `Q${q} ${year}`,
  halfYear: ({ h, year }) => `H${h} ${year}`,
  searchWithin: (what) => `Search ${what}`,
  searchList: (noun) => `Search ${noun.other}`,
  removeFilter: (label) => `Remove ${label} filter`,
  seeHitsIn: ({ hits, year }) => `See ${hits} in ${year}`,
  datePresets: {
    "this-month": "This month",
    "last-month": "Last month",
    quarter: "This quarter",
    year: "Year",
    "last-30": "Last 30 days",
  },
  pickPeriod: (facet) => `${facet}: choose a period`,
  monthsOf: ({ facet, year }) => `${facet}: month in ${year}`,
  from: "From",
  to: "To",
  fromOf: (facet) => `${facet} from`,
  toOf: (facet) => `${facet} to`,
  dateReversed: "Choose a date on or after the From date.",
  notAnAmount: (example) => `Enter an amount, for example ${example}.`,
  amountReversed: "Choose an amount at least as large as From.",
  anyAmount: "any",
  inThisList: "In this list",
  recentlyPicked: "Recently picked",
  noMatchFor: (query) => `No results for “${query}”.`,
  typeAName: "Type a name to search.",
  searchFacet: (facet) => `Search ${facet}`,
  namePlaceholder: "Enter a name…",
  searchFacetPlaceholder: (facet) => `Search ${facet}…`,
  nothingMatches: (query) => `No results for “${query}”.`,
  loadingFacet: (facet) => `Loading ${facet}…`,
  resetFacet: (facet) => `Reset ${facet}`,
  backToFilters: "Back to the filters",
  allFiltersShown: "Every filter is already in the row.",
  changeFilter: (statement) => `${statement}. Change filter`,
  setFilter: (label) => `${label}. Set filter`,
  sheetDescription: "Choose what you want to see. The list changes when you press the button below.",
  allFilters: "All filters",
  countingHits: "Counting results…",
  show: "Show",
  showHits: ({ n, count }) => [`Show ${count}`, plural("en", n, { one: "result", other: "results" }), ""],
  searchPlaceholder: "Search…",
  searchMorePlaceholder: "Keep searching…",
  searchesIn: (fields) => `Searches ${fields}`,
  searchesInSentence: (fields) => `Searches ${fields}.`,
  arrowToSuggestions: "Press Down to reach the suggestions.",
  suggestionsLabel: "Suggestions",
  suggestionCount: ({ n, count }) =>
    plural("en", n, { one: `${count} suggestion`, other: `${count} suggestions` }),
  searchingFor: (query) => `Searching for “${query}”…`,
  forQuery: (query) => `for “${query}”`,
  showInList: ", show in the list",
  suggestOpen: "open",
  suggestAsFilter: "as filter",
  amountSuggestion: ({ facet, range, exact }) => `${facet} ${exact ? "exactly " : ""}${range}`,
  onlySymbols: "Symbols alone don’t search the list.",
  minChars: (n) => `The list searches from ${n} characters.`,
  notSearched: (raw) => `“${raw}” doesn’t search the list.`,
  amountPressEnter: (raw) => `“${raw}” is an amount: press Enter to make it a filter.`,
  amountPickIt: (raw) => `“${raw}” is an amount and isn’t searched: pick it as a filter.`,
  matchIn: (field) => `Match in ${field}:`,
  notUpdated: "List not updated.",
  lastState: "You see the last loaded state.",
  offlineSaid: "You’re offline. Filtering works again once you’re online.",
  offline: "Filtering works again once you’re online.",
  retry: "Try again",
  sumPrefix: "Total:",
  partOf: "of these ",
  income: "income",
  expenses: "expenses",
  nothingFoundFor: (query) => `No results for “${query}”`,
  notThisYear: (year) => `Not this year, but in ${year}.`,
  searchFindsNothing:
    "The search finds nothing even without filters. Check the spelling, or search for part of the word.",
  checkSpelling: "Check the spelling, or search for part of the word.",
  noneMatchSearchAndFilters: (noun) => `No ${noun.other} match your search and these filters.`,
  noneMatchFilters: (noun) => `No ${noun.other} match these filters.`,
  resetEverything: "Reset everything",
  resetAllFilters: "Reset all filters",
  withoutSearch: (hits) => `Without search: ${hits}`,
  withoutFacet: ({ facet, hits }) => `Without ${facet}: ${hits}`,
  broaden: "Broaden the search",
  allHitsSelected: (scope) =>
    scope ? `All results (${scope}) are selected.` : "All results are selected.",
  visibleSelected: ({ n, count, noun }) => {
    const w = plural("en", n, noun);
    return plural("en", n, {
      one: `The 1 visible ${w} is selected.`,
      other: `All ${count} visible ${w} are selected.`,
    });
  },
  selectionCleared: "Selection cleared.",
  selectedOf: ({ n, count, noun }) => `${count} ${plural("en", n, noun)} selected.`,
  clearSelection: "Clear selection",
  selectAllHits: ({ n, count }) =>
    plural("en", n, { one: "Select the 1 result", other: `Select all ${count} results` }),
  allHits: ({ n, count }) => plural("en", n, { one: "The 1 result", other: `All ${count} results` }),
  selectedCount: (count) => `${count} selected`,
  together: "total",
  endSelection: "End selection",
  moreActions: (title) => `More actions – ${title}`,
  moreActionsDescription: "More actions for this list.",
  moreActionsUntitled: "More actions",
  editFiltersSuffix: "– edit filters",
  ascending: "ascending",
  descending: "descending",
  sortedPrefix: "Sorted:",
  sort: "Sort",
};

/** The list family: its name and English defaults. */
export const listMessages = /* @__PURE__ */ defineFamily("list", listMessagesEn);

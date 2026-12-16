# Lists, tables and empty states

## URL state

A list's search, filters, sort, page, page size and view are the page's state: they live in
the URL, so Back, reload, a shared link and a bookmark restore the list.

- Build the list on `createListQuery` from `@aurora/svelte/list-query`, and read the same URL
  on the server with `parse` from `@aurora/svelte/query` (the next section shows both).
- **The list query owns the parameter names.** Never write `?page=` or a filter parameter by
  hand, never parse them yourself: the words are the library's and can change in a release
  (the release notes then say how to redirect old links).
- An app that changed its own URL words redirects old links in its own `load` or hook.
- On SvelteKit 3, `page.url` is a read-only URL type. Versions before the library's
  read-only-URL fix reject it in the type check: pass `new URL(page.url.href)` until the app's
  version accepts it.

## A list in SvelteKit, end to end

1. **One definition, shared.** `src/lib/<list>.ts` exports the list's `ListQueryDef`:
   its facets, `sort` keys and `defaultSort`, and `mode: "server"` when the server filters
   (any list that loads from a database). Server and page import the same object, so they
   read the URL alike.
2. **The server reads the URL.** In `+page.server.ts`, `load({ url })` calls `parse(def, url)`
   from `@aurora/svelte/query` and returns the result for that state (from the database, or
   `runClientQuery(buildIndex(rows, …), state)` for an in-memory list). A layout that
   prerenders (`export const prerender = true`) cannot read the URL: set
   `export const prerender = false` on the list's route.
3. **The page drives the URL.** `createListQuery(def, page.url, data.result, { navigate })`
   with `navigate` calling `goto(href, { replaceState: replace, keepFocus: true, noScroll: true })`,
   and an `$effect` that calls `query.update(page.url, data.result)` after each navigation.
4. **The head comes from the library.** `QueryRow` (inside `ListHead`'s `query` prop, or
   alone) holds the search, the facets, the sort and the result line. It shows only as much
   as the list needs: a short list gets search only. Read `QueryRow`'s "use / instead" in
   `kit.json`, and set the definition's `tier` only when the list needs more than its size
   suggests.
5. **Selection and bulk actions.** Selection is page state, not URL state, and covers only
   rows that are shown: a filter that hides a selected row drops it from the selection. A
   `Checkbox` in each row's `leading` (with the row's name as its label), `SelectionBar`
   docked by `ListHead` (or `placement="dock"`), and a bulk action that submits a native
   form with one hidden `id` input per selected row to a form action. Report the outcome
   with a toast, and keep the rows the action skipped visible with the reason.

## Parts

| Need                                                            | Part                                                                                                                                          |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Search, facets, active filters, views, result line              | `@aurora/svelte/list-query`: `SearchField`, `QueryRow`, `FacetTrigger`, `FilterSheet`, `FacetRail`, `ActiveFilters`, `ViewTabs`, `ResultLine` |
| The list's head with sort, actions and the docked selection bar | `ListHead` (`@aurora/svelte/list-toolbar`)                                                                                                    |
| Rows of entities                                                | `EntityRow` and friends; check `kit.json` for the list family                                                                                 |
| Tabular data                                                    | `@aurora/svelte/table` (`import * as Table`): presentational parts; the app renders rows                                                      |
| Paging                                                          | `Pagination`, or `ListContinuation` for "show more"                                                                                           |
| Selected rows and bulk actions                                  | `SelectionBar`; flush on phones, a wide floating card from medium widths                                                                      |

## Rows and tables

- A row that opens a record is a real link (`<a href>`), so middle-click and "open in new
  tab" work on the whole row.
- Numbers align on their end edge in tabular figures; a total row sits under its column.
- Names may be cut on a phone; the status and the amount stay whole.

## Empty and no-results states

- `EmptyState` (`@aurora/svelte/empty-state`) and `NoResults` (`@aurora/svelte/list-query`)
  need `headingLevel`: the next level under the page's heading structure (usually 2).
- `live` on an empty state only when the person's own search or filter produced it, so a
  screen reader hears "no results"; a list that is empty on arrival is not announced.
- An empty list says what the list is for and offers the action that fills it; a filtered
  empty list offers to clear the filters.

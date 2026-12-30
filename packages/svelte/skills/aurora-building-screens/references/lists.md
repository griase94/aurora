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
- On SvelteKit 3, `page.url` is a read-only URL type. The list query and the nav helpers take
  it as it is from 0.21.2; on an older version pass `new URL(page.url.href)`.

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
   and an `$effect` that calls `query.update(page.url, data.result)` after each navigation.
   `navigate` goes through `sveltekitRouter` from `@aurora/svelte/sveltekit`:

   ```ts
   const navigate = (href: string, { replace }: { replace: boolean }) =>
     sveltekitRouter.goto(href, {
       replaceState: replace,
       keepFocus: true,
       noScroll: true,
     });
   ```

   It puts these options in the words of the installed SvelteKit. The app's own `goto` on
   version 3 has no `keepFocus` and `noScroll`, and without them the search field loses the
   focus as the URL changes.

4. **The head comes from the library.** `QueryRow` holds the search, the facets, the sort and
   the result line, alone or in `ListHead` as `query={{ query, parts: LIST_QUERY_PARTS }}`
   (the parts come from `@aurora/svelte/list-query`). It shows only as much as the list
   needs: a short list gets search only. Read its card
   (`pnpm exec aurora-skills component QueryRow`), and set the definition's `tier` only when
   the list needs more than its size suggests.
   The head and the row have two forms: the phone form (icons on a pinned title line, filters
   behind one button, the act on its own line) and the wide one (the open search, the triggers,
   the sort and the key figures in a row). `narrowBy` on the ListHead says what makes it narrow: the window
   under 48rem, itself under 34rem (544 px), or `either` of the two (default). `"self"` is for a
   small tablet that should show its tools, `"window"` for a narrow column that should keep them. Give the head its column and add no window breakpoint around or inside it: it shows the
   right one of a `filter` or `sort` snippet's two carriers by itself. A class of your own that
   has to know the form asks `list-phone:` or `list-wide:`, never `md:`. Look at the list at 390,
   744 and 1440 px.
5. **Selection and bulk actions.** Selection is page state, not URL state, and covers only
   rows that are shown: a filter that hides a selected row drops it from the selection. A
   `Checkbox` in each row's `leading` (with the row's name as its label), `SelectionBar`
   docked by `ListHead` (or `placement="dock"`), and a bulk action that submits a native
   form with one hidden `id` input per selected row to a form action: `SelectionBar` only calls
   `oncommit`, so call the form's `requestSubmit()` there, never a `fetch` of your own. In the
   `index-list` template the app's place is the prop `onapprove(ids)`: submit the form there and
   return a promise that settles with the form action's result (`false` when it was refused);
   the screen's own `approve` stays as it is. Report the outcome
   with a toast, and keep the rows the action skipped visible with the reason.

## Parts

| Need                                                            | Part                                                                                                                                          |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Search, facets, active filters, views, result line              | `@aurora/svelte/list-query`: `SearchField`, `QueryRow`, `FacetTrigger`, `FilterSheet`, `FacetRail`, `ActiveFilters`, `ViewTabs`, `ResultLine` |
| The list's head with sort, actions and the docked selection bar | `ListHead` (`@aurora/svelte/list-toolbar`)                                                                                                    |
| Rows of entities                                                | `EntityRow`, `EntityList`: `aurora-skills component <Name>`                                                                                   |
| Tabular data                                                    | `@aurora/svelte/table` (`import * as Table`): presentational parts; the app renders rows                                                      |
| Paging                                                          | `Pagination`, or `ListContinuation` for "show more"                                                                                           |
| Selected rows and bulk actions                                  | `SelectionBar`; docked, flush on phones and a card from a 40rem (640 px) window                                                               |

## Rows and tables

- A row that opens a record is a real link (`<a href>`), so middle-click and "open in new
  tab" work on the whole row.
- Numbers align on their end edge in tabular figures; a total row sits under its column.
- A table whose rows are only read says so: `<Table.Root rowUse="read">`. Under a finger rows
  are touch targets by default (`rowUse="press"`, at least 44 px), and the table cannot know
  that yours hold nothing to press. With `read` they keep the density's height (40 px, compact
  32, `touch` 48), also while they load. A sortable head does not count: it keeps its own
  touch height.
  - Leave the default where any row holds a link, an action, a selection, an `onclick` or a
    control. One found in a `read` table takes all its rows back to the touch height.
  - Leave it too where the table cannot see the handler, or the target stays low: on markup of
    your own (`<span onclick>` in a cell, a raw `<tr>`), on `Table.Body` or further out, or
    added in code (`use:`, `{@attach}`, `addEventListener`).
- Names may be cut on a phone; the status and the amount stay whole.

## Empty and no-results states

- `EmptyState` (`@aurora/svelte/empty-state`) and `NoResults` (`@aurora/svelte/list-query`)
  need `headingLevel`: the next level under the page's heading structure (usually 2).
- Zero hits are announced once. A `QueryRow` or a `ResultLine` does it already: under it stands
  `NoResults` (below a `QueryRow` with `underQueryRow`), which stays silent. `live` is for an
  `EmptyState` with neither above it, after the person's own search or filter. A list that is empty
  on arrival is not announced.
- An empty list says what the list is for and offers the action that fills it; a filtered
  empty list offers to clear the filters.

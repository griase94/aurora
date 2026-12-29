# The top bar names a scrolled list

- Inside an `AppShell` a `ListHead` with a `title` hands its heading to the top bar, as `PageHeader` does: once the heading has gone under the bar, the bar shows it. The shell's `titleInBar` decides when, for lists too: with `"always"` the list's title stands in the bar before any scrolling, with `"phone"` it does so below a 40rem shell, there in the brand's place. A shell with `navigation="top"` shows no title.
- Below a 48rem window the list's own pinned line names it, so the bar shows no title while that line is pinned, and none in search or selection mode, with `titleInBar="always"` too. A head that does not pin (`sticky={false}`, large text) hands its title over as from 48rem.
- The heading that came last has the bar. Under a `PageHeader` with a title, a `ListHead` with a title takes it: the bar no longer shows the header's title, and says nothing between the two headings. The same goes for several lists on a page, and for a `ListHead` with a title in a dialog: while it is open the page's title leaves the bar, and with `"always"` the dialog's stands there. In all of these leave the `title` of the list out and write its heading yourself.
- A `ListHead` without `title` hands over nothing. For a list in a box that scrolls by itself the title in the bar is not promised. A `PageHeader` with only a `back` above the list keeps its arrow in the bar (`backInBar`), also while the list's own line holds the title.
- Find: `grep -rn -A12 "<ListHead" src` for heads with a `title`, also one in a spread or behind a wrapper of your own: search for the wrapper's tag next. Then `grep -rn "titleInBar" src` for what the shell does. In tests: `grep -rnE "app-shell-title|app-shell-brand" src tests e2e`. The bar's title is filled on list pages now, a search for the list's title as a text can find two elements, and the brand's link is `inert` while the title stands in its place.
- Do: nothing where the new title is welcome. To keep it out, set `titleInBar="never"` on the shell for the routes of these lists only. On every route it would also take away the titles of `PageHeader` pages.
- Check: a list scrolled and at rest, on a phone and on a desktop; a page with a header and a list; a dialog with a list in it.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-toolbar"],
      "look": "changed",
      "was": "Once a list was scrolled, the app shell's bar showed no title for it.",
      "now": "It shows the list's title, as it does for a page with a PageHeader. Below a 48rem window it shows none while the list's own line is pinned.",
      "keep": {
        "manual": "Set `titleInBar=\"never\"` on the AppShell for the routes whose page is named by a ListHead with a `title`, and leave the other routes as they are: `never` on every route also takes the titles of PageHeader pages out of the bar. Where a PageHeader with a title stands above the list, leave out the ListHead's `title` and write that heading yourself instead.",
        "find": "<ListHead\\b"
      },
      "story": "components-data-display-listhead--in-shell",
      "design": ["lists", "navigation"]
    },
    {
      "components": ["app-shell", "_shared"],
      "look": "same",
      "why": "The bar draws the title and the arrow as before; each now waits for its own element."
    }
  ]
}
```

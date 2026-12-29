# The top bar names a scrolled list

- Inside an `AppShell` a `ListHead` with a `title` hands its heading to the top bar, as `PageHeader` does: once the heading has gone under the bar, the bar shows it. The shell's `titleInBar` decides when, for lists too: with `"always"` or `"phone"` the list's title now stands in the bar before any scrolling, on a phone in the brand's place.
- Below a 48rem window the list's own pinned line names it, so the bar shows no title while that line is pinned, and none in search or selection mode, with `titleInBar="always"` too. A head that does not pin (`sticky={false}`, large text) hands its title over as from 48rem.
- A `ListHead` without `title` hands over nothing. For a list in a box that scrolls by itself the title in the bar is not promised. In a dialog, or for a second list on a page, leave `title` out.
- A `PageHeader` with only a `back` above the list keeps its arrow in the bar (`backInBar`), also while the list's own line holds the title.
- To keep the bar without titles set `titleInBar="never"` on the shell. That holds for every page.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-toolbar"],
      "look": "changed",
      "was": "Once a list was scrolled, the app shell's bar showed no title.",
      "now": "It shows the list's title, as it does for a page with a PageHeader.",
      "keep": {
        "prop": {
          "component": "AppShell",
          "name": "titleInBar",
          "value": "never"
        }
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

# A list's title line can take the top bar's place on a phone

- `ListHead` has `pinAt`: `"under-bar"` (default, as before) or `"bar"`. With `"bar"`, below a 40rem `AppShell`, the title and the tools pin in the place of the shell's top bar instead of under it, and `meta` scrolls away with the page. Search and selection keep the line where it is.
- Nothing to do on upgrade. An app that shows two pinned lines over a long list may set it per list, where people do not need what the bar holds (account, search, loading line) while they scroll.
- On a phone, opening or leaving the search of a scrolled `ListHead` keeps the place in the list. It used to scroll back to the start. Leaving a selection with its X keeps the place too, and so does Tab from one tool of the line to the next. In Safari the rows still move by the height of the `meta` that folds away or comes back. Safari also scrolls back while someone types in that search (to the start with `AppShell`'s `scroll="main"`, a little with each key otherwise), and with `scroll="main"` on Tab.
- A `Dialog`, `Sheet` or `Popover` that closes gives focus back without scrolling the page when its trigger is in sight in a pinned line: a scrolled list's title line, or a sticky part of your own with `use:stuck`. Everywhere else focus returns as before.
- As before, and with either `pinAt`: a sticky head of your own right under the list's line, such as a month row, carries `data-pinned-under` beside `use:stuck`: without it the line's soft edge lies over its words. Find: `grep -rn "list-head-h" src`.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-toolbar"],
      "look": "same",
      "why": "Only a list that sets the new pinAt=\"bar\" looks different; in the default the pinned line's controls get a scroll margin, which nobody sees."
    },
    {
      "components": ["app-shell"],
      "look": "same",
      "why": "The shell says on its main whether it is narrower than 40rem, for the list head to read."
    },
    {
      "components": ["_shared", "overlay"],
      "look": "same",
      "why": "Where the page scrolls to when focus moves, and how a title reaches the shell's bar; nothing is drawn differently."
    }
  ]
}
```

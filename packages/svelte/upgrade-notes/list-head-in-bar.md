# A list's title line can take the top bar's place on a phone

- `ListHead` has `pinAt`: `"under-bar"` (default, as before) or `"bar"`. With `"bar"`, below a 40rem `AppShell`, the title and the tools pin in the place of the shell's top bar instead of under it, and `meta` scrolls away with the page. Search and selection keep the line where it is.
- Nothing to do on upgrade. An app that shows two pinned lines over a long list may set it per list, where people do not need what the bar holds (account, search, loading line) while they scroll.
- On a phone, opening or leaving the search of a scrolled `ListHead` keeps the place in the list. It used to scroll back to the start. Leaving a selection with its X keeps the place too.
- A sticky head of your own right under the list's line, such as a month row, carries `data-pinned-under` beside `use:stuck`: without it the line's soft edge lies over its words. Find: `grep -rn "list-head-h" src`.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-toolbar"],
      "look": "same",
      "why": "Only a list that sets the new pinAt=\"bar\" looks different; the default renders the same classes and attributes."
    }
  ]
}
```

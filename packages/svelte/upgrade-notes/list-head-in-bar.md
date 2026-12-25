# A list's title line can take the top bar's place on a phone

- `ListHead` has `pinAt`: `"under-bar"` (default, as before) or `"bar"`. With `"bar"`, below a 40rem `AppShell`, the title and the tools pin in the place of the shell's top bar instead of under it, and `meta` scrolls away with the page. Search and selection keep the line where it is.
- Nothing to do on upgrade. An app that shows two pinned lines over a long list may set it per list, where people do not need what the bar holds (account, search, loading line) while they scroll.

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

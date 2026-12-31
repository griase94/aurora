# The page stays where it is when a control of the shell's frame takes the focus

- `AppShell`: with a scrolled page, moving the focus to the search, the brand, the account menu or a link of the
  sidebar no longer scrolls the page. Before, the page went back towards its start, or moved by 12 to 24px.
- Nothing to do. An app that keeps the scroll position itself around such a focus can drop that.
- Find: `grep -rn "preventScroll" src`.
- Check: scroll a long page, press Tab through the top bar and the sidebar, and the page stands still.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell"],
      "look": "same",
      "why": "Only the room kept free while something is scrolled into view changes, and only while the focus is in the frame."
    }
  ]
}
```

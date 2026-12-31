# The page stays where it is when a control of the shell's frame takes the focus

- `AppShell`: with a scrolled page, moving the focus to the search, the brand, the account menu or a link of the
  sidebar no longer scrolls the page. Before, the page went back towards its start, or moved by 12 to 24px.
- `GlobalSearch`: a list that is open while the window changes its width, such as a tablet being turned, stays inside
  the window. Before, it kept its side and could widen the page by some pixels.
- Nothing to do. An app that keeps the scroll position itself around such a focus can drop that; so can one that gives
  the controls of the bar a negative `scroll-margin`.
- Find: `grep -rnE "preventScroll|scroll-margin|scroll-m[tby]?-" src`.
- Check: scroll a long page, press Tab through the top bar and the sidebar, and the page stands still. Open the search at 1024px and
  narrow the window to 744px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell"],
      "look": "same",
      "why": "Only the room kept free while something is scrolled into view changes, and only while the focus is in the frame."
    },
    {
      "components": ["global-search"],
      "look": "same",
      "why": "The list opens where it did; only one that is already open chooses its side again when the width changes."
    }
  ]
}
```

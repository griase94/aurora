# The system's Back can close the app shell's drawer, and two places are enough for a bar

- Offered: with `navCloseOnBack` the system's Back closes the open drawer of `AppShell` instead of
  leaving the page, in a browser that tells a page about it (Chromium, so Android). Without it nothing
  changes. The swipe of an iPhone still leads to the page before.
- `BottomNav`, `AppShell`'s `bottomItems` and `navigation="top"` take two places without a warning.
- Find: `grep -rnE "CloseWatcher|popstate" src` beside an `AppShell`, for a Back of your own.
- Do: nothing. To use it, set `navCloseOnBack` and drop a `CloseWatcher` of your own for the drawer.
- Check: with `navCloseOnBack`, open the drawer on an Android phone and go Back: the page stays.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell", "bottom-nav"],
      "look": "same",
      "why": "Back and the number of places are behaviour and a warning; no style changes."
    }
  ]
}
```

# Back closes the app shell's drawer, and two places are enough for a bar

- In a browser that tells a page about the system's Back (Chromium, so Android) Back now closes
  the open drawer of `AppShell` instead of leaving the page. `navCloseOnBack={false}` keeps the
  former behaviour. The swipe of an iPhone still leads to the page before.
- `BottomNav`, `AppShell`'s `bottomItems` and `navigation="top"` take two places without a warning.
- Find: `grep -rnE "beforeNavigate|pushState|popstate" src` beside an `AppShell`, for a Back of your own.
- Do: drop a `CloseWatcher` of your own that closed the drawer; keep a history entry of your own, if
  you have one for iPhones, with `navCloseOnBack={false}`.
- Check: open the drawer on an Android phone and go Back: the page stays.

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

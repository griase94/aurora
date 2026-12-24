# Back closes the app shell's drawer, and two places are enough for a bar

- In a browser that tells a page about the system's Back (Chromium, so Android) Back now closes
  the open drawer of `AppShell` instead of leaving the page. `closeNavOnBack={false}` keeps the
  former behaviour.
- For every browser, iOS included: `navHistoryEntry="menu"`. The open drawer owns a history entry
  under that key, through the Aurora router, and a link inside replaces it.
- `BottomNav`, `AppShell`'s `bottomItems` and `navigation="top"` take two places without a warning.
- Find: `grep -rnE "beforeNavigate|pushState|popstate" src` beside an `AppShell`, for a Back of your own.
- Do: drop code of your own that closed the drawer on Back, and name a `navHistoryEntry` if your app
  is used on iPhones.
- Check: open the drawer on a phone and go Back: the page stays. Open it, follow a link and go Back:
  the page before, without the drawer.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell", "bottom-nav", "overlay"],
      "look": "same",
      "why": "Back and the number of places are behaviour and a warning; no style changes."
    }
  ]
}
```

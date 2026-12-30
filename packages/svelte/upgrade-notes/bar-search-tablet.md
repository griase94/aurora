# The search in the top bar is a field on a small tablet

- `AppShell` tells the `command` snippet `iconOnly` below a 40rem shell, where a phone ends. Before, it did so below 52rem,
  so an upright tablet had a search behind an icon. Beside a docked sidebar (`navigation="sidebar"`) it is still 52rem.
- The field grows with the bar, from 16rem (14rem beside a `scope`) to 24rem. Before, it was 24rem from 52rem on. At 1024px
  and wider it is as it was, unless the bar itself is under 48rem.
- From a 40rem shell the bar stays on one line. Where its parts do not fit, the title is cut first, then the scope, then
  the search gives way. Before, a long scope sent the search to a second line. With `backInBar` the arrow and the title now both
  stand there where a shorter scope makes the room.
- Find: `grep -rn "iconOnly" src`. Look for a `command` snippet that draws a button with words in place of a field.
- Do: put such words in an element with `truncate`, so they end in dots in 14rem. To keep the icon up to 52rem, set
  `commandFieldFrom="wide"`; to keep one width, set `--au-app-shell-command-width: 24rem`.
- Check: a page with a scope and a long title at 744 and 1024 px, at rest and scrolled.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "Between 40rem and 52rem the search in the top bar was an icon.",
      "now": "It is a field from 40rem.",
      "keep": {
        "prop": {
          "component": "AppShell",
          "name": "commandFieldFrom",
          "value": "wide"
        }
      },
      "story": "components-page-frames-appshell--scope",
      "design": ["layout"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "The search field was 24rem wide from a 52rem shell on, and a long scope beside it broke the bar into two lines.",
      "now": "It grows from 16rem, or 14rem beside a scope, to 24rem with the bar, and the bar stays on one line.",
      "keep": {
        "css": "[data-slot=\"app-shell\"] { --au-app-shell-command-width: 24rem; }"
      },
      "story": "components-page-frames-appshell--scope",
      "design": ["layout"]
    }
  ]
}
```

# The search in the top bar is a field on a small tablet

- `AppShell` tells the `command` snippet `iconOnly` below a 40rem shell, where a phone ends. Before, it did so below 52rem,
  so an upright tablet had a search behind an icon. Beside a docked sidebar (`navigation="sidebar"`) it is still 52rem.
- Below a 64rem shell the field is 16rem wide, 14rem beside a `scope`, and grows with the bar to 24rem. Beside a docked
  sidebar there is less room, so there it keeps to 16rem or 14rem. Before, it was 24rem from 52rem on. From 64rem on
  the field is as before: there a long scope can still send the search to a second line.
- Between 40rem and 64rem the bar stays on one line. Where its parts do not fit, the brand leaves first, then the title is
  cut to 6rem, then the scope ends in dots, and the search gives way last. Before, a long scope sent the search to a second
  line. With `navigation="top"` the brand keeps its width and the scope is cut; from 56rem on, where the links stand in the
  row, the search narrows to 10rem before they do, and the scope keeps its width. A title that would leave the
  scope less than 9rem stays out of the bar, also with `titleInBar="always"`.
- From 40rem on, a desktop too, a brand of your own beside a scope is as wide as it is while the row has the room, and is
  then cut at its end; before, it lay over the scope. A logo without a width of its own keeps `--au-app-shell-brand-width`. A name
  with `truncate` ends in dots beside an `<svg>`, and is cut without them beside an `<img>`. Put an `<img>` icon and its name
  in one box and give the icon `shrink-0`: without the box a cut brand loses the icon.
- There a scope that is a button or a link is cut at its own edge, as on a phone: a dot that hangs over its side does not show.
- Find: `grep -rnE "iconOnly|--au-app-shell-command-width" src`. Look for a `command` snippet that draws a button with
  words in place of a field, and for a width of your own: it now counts from 40rem on.
- Do: put such words in an element with `truncate`, so they end in dots in 14rem. To keep the icon up to 52rem, set
  `commandFieldFrom="wide"`.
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
      "was": "Between 52rem and 64rem the search field was 24rem wide.",
      "now": "It grows from 16rem, or 14rem beside a scope, to 24rem with the bar.",
      "keep": {
        "css": "@container app-shell (52rem <= width < 64rem) { [data-slot=\"app-shell\"] [data-slot=\"app-shell-topbar-row\"] > [data-slot=\"app-shell-command\"][data-slot]:not([data-icon-only]) { flex-basis: var(--au-app-shell-command-width, 24rem); } }"
      },
      "story": "components-page-frames-appshell--scope",
      "design": ["layout"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "Between 40rem and 64rem a long scope broke the top bar into two lines, and a title beside it could be cut to a few letters.",
      "now": "The bar stays on one line, and a title that would leave the scope no room stays out.",
      "keep": {
        "none": "defect",
        "why": "a bar of two lines covers the page and moves it while one scrolls"
      },
      "story": "components-page-frames-appshell--scope",
      "design": ["layout"]
    }
  ]
}
```

# The app frame has a named look, and its bars stand on the page's ground

- The top and bottom bars take the page's ground instead of the raised surface. Do: `--au-app-shell-bar-surface: var(--au-surface-raised)` brings the raised bars back. Set `--au-app-shell-bar-surface` also when `--au-app-shell-ground` is a gradient or an image, because the fade under a bar needs a flat colour. A list's stuck head and, on a phone, an action bar or a selection dock follow the bars. Find: `grep -rn "app-shell-ground" src`.
- The title of the page's `PageHeader` stands in the top bar once its heading has gone under it, on a phone in the place of the brand. Do: `titleInBar="never"` keeps the bar as it was. An app that shows a title in the bar itself removes one of the two.
- The bottom bar's centre action is a 56 px circle in the primary button's fill, 20 px above the bar, and wears the quiet tint while the page has a primary button or pins an action of its own. Do: `actionLook="tint"` is the nearest to the former quiet one. Utility classes on that button no longer change its fill, corners or shadow: use the `--au-bottom-nav-action-*` hooks. Find: `grep -rnE "bottom-nav-action|action=\{" src`.
- The bottom bar marks the current cell with a pill behind the icon instead of the sliding line. Do: `navMark="bar"` has a line, in the sidebar, the rail and the top links too.
- Cells at rest in the bottom bar are in `--au-ink-3`. Do: `--au-app-shell-nav-ink-muted: var(--au-ink-2)` on the bottom bar (`[data-slot="bottom-nav"]`) brings the darker ones back; on the shell it also changes the sidebar's quiet text.
- `PageHeader` leaves 2rem under itself on a page from 48rem, a pane's header (`headingLevel` from 2) still 1.5rem. Do: `--au-page-header-gap: 1.5rem` brings the former gap back.
- Hooks that moved. Find: `grep -rnE "app-shell-nav-active-(ink|fill)|--au-current-(fill|ink)" src`. Do: the bottom bar's line reads `--au-app-shell-nav-indicator`, no longer `--au-app-shell-nav-active-ink`; `--au-app-shell-nav-active-fill` now also paints the bottom bar's current cell; the current item reads `--au-selected-tint` and `--au-selected-text` instead of `--au-current-fill` and `--au-current-ink`. An app that set the `--au-current-*` pair for the navigation sets `--au-app-shell-nav-active-fill` and `-ink` instead.
- A page starts 0.75rem under the top bar, 1rem from 48rem, instead of 1.5rem and 2rem, because the bar has the page's ground. Do: with raised bars of your own set `--au-page-top: 2rem`; `frame="tone"` and `"sheet"` keep the former room by themselves.
- A SideNav inside a PageShell marks its current item in a neutral tone. Do: `navMark="tint"` brings the brand surface back.
- The panel's hairline is gone in Dark, where the panel is lighter than the page. Do: `--au-app-shell-nav-edge: var(--au-edge-hairline)` draws it again.
- The top links' current item is a full pill. Do: `--au-app-shell-nav-radius: var(--au-radius-control)` rounds every navigation mark like a control.
- Icons in the sidebar and the drawer are 20 px instead of 18, so labels start 2 px later. There is no hook for the former size.
- The rail's current item is a pill of 56 by 32 px at every `railLabels` value; without labels it was a 44 px circle. Its corners are `--au-app-shell-nav-radius`; there is no hook for the former circle.
- Tests: the top bar's home link is `inert` while the title stands in its place, and `data-indicator` on the bottom bar comes with `navMark="bar"` only.
- Check: a list and a detail page in Light and Dark, scrolled, on a phone and on a desktop; the bottom bar beside a page with a sticky action bar or an open selection.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "app-shell",
        "list-toolbar",
        "sticky-action-bar",
        "selection-bar"
      ],
      "look": "changed",
      "was": "The top and bottom bars had the raised surface, and so had a list's stuck head and, on a phone, an action bar or a selection dock. A page started 1.5rem under the top bar, 2rem from 48rem.",
      "now": "All of them have the page's ground, and the page starts 0.75rem under the top bar, 1rem from 48rem.",
      "keep": {
        "css": [
          "[data-slot=\"app-shell\"] { --au-app-shell-bar-surface: var(--au-app-shell-nav-surface, var(--au-surface-raised)); }",
          "[data-slot=\"app-shell\"][data-slot][data-slot][data-slot] [data-slot=\"app-shell-main\"] { --_page-top: 1.5rem; --_page-top-wide: 2rem; }",
          "[data-slot=\"app-shell\"][data-slot][data-slot] [data-slot=\"app-shell-main\"] :is([data-slot=\"list-head-bar\"], [data-slot=\"sticky-action-bar\"]) { --au-pinned-fill: initial; --au-pinned-ground: var(--au-surface-raised); }",
          "@container app-shell (width < 40rem) { [data-slot=\"app-shell\"][data-slot][data-slot] [data-slot=\"app-shell-main\"] [data-sticky-footer] { --au-pinned-ground: initial; } }",
          "@container app-shell (width < 40rem) { [data-slot=\"app-shell\"][data-slot][data-slot] [data-slot=\"app-shell-main\"] [data-slot=\"selection-dock\"] { --au-pinned-fill: var(--selection-bar-bg, var(--au-surface-raised)); } }"
        ]
      },
      "design": ["layout", "navigation", "elevation"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "The top bar showed the brand all the time.",
      "now": "The page's title takes its place once the heading has gone under the bar.",
      "keep": {
        "prop": {
          "component": "AppShell",
          "name": "titleInBar",
          "value": "never"
        }
      },
      "design": ["navigation", "layout"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "The sidebar had a hairline in Dark too.",
      "now": "In Dark it has none, because it is lighter than the page.",
      "keep": {
        "css": "[data-slot=\"app-shell\"] { --au-app-shell-nav-edge: var(--au-edge-hairline); }",
        "hooks": ["--au-app-shell-nav-edge"]
      },
      "design": ["edges", "navigation"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "The current link of the top navigation had the corners of a control and the weight of the others.",
      "now": "It is a full pill in semibold, and every link keeps the room of its semibold word.",
      "keep": {
        "css": [
          "[data-slot=\"app-shell-top-nav\"] { --au-app-shell-nav-radius: var(--au-radius-control); }",
          "[data-slot=\"app-shell-top-list\"][data-slot][data-slot] a[data-current] { font-weight: 500; }",
          "[data-slot=\"app-shell-top-list\"][data-slot] [data-slot=\"app-shell-top-label\"]::after { content: none; }"
        ]
      },
      "design": ["navigation", "layout"]
    },
    {
      "components": ["app-shell", "side-nav"],
      "look": "changed",
      "was": "The current item wore the tint and the ink of `--au-current-fill` and `--au-current-ink`.",
      "now": "It wears those of a selection, `--au-selected-tint` and `--au-selected-text`.",
      "keep": {
        "css": ":is([data-slot=\"app-shell\"], [data-slot=\"side-nav\"]) { --au-app-shell-nav-active-fill: var(--au-current-fill); --au-app-shell-nav-active-ink: var(--au-current-ink); }",
        "hooks": [
          "--au-app-shell-nav-active-fill",
          "--au-app-shell-nav-active-ink"
        ]
      },
      "design": ["navigation", "colour"]
    },
    {
      "components": ["side-nav"],
      "look": "changed",
      "was": "Icons in the sidebar and the drawer were 18 px. In a rail without labels the current item was a 44 px circle, with labels its word was semibold. The parent of the current item was semibold.",
      "now": "The icons are 20 px, so labels start 2 px later. The rail's current item is a pill of 56 by 32 px and its word has the active ink; the parent of the current item has the strong ink and a heavier icon.",
      "keep": {
        "manual": "In the app's own stylesheet, outside any layer, set `inline-size: 1.125rem; block-size: 1.125rem` on the `svg` in `[data-slot=\"side-nav-icon\"]`. For the circle set `inline-size: var(--au-hit-min); block-size: var(--au-hit-min); border-radius: 9999px` on `[data-layout=\"rail\"] [data-rail] > * > [data-slot=\"side-nav-icon\"]`."
      },
      "design": ["navigation", "layout"]
    },
    {
      "components": ["side-nav", "page-shell"],
      "look": "changed",
      "was": "A SideNav inside a PageShell marked its current item with the brand's tint.",
      "now": "It marks it in a neutral tone.",
      "keep": {
        "manual": "Give each SideNav inside a PageShell `navMark=\"tint\"`."
      },
      "design": ["navigation", "layout"]
    },
    {
      "components": ["bottom-nav"],
      "look": "changed",
      "was": "The cells at rest in the bottom bar were in `--au-ink-2`.",
      "now": "They are in `--au-ink-3`.",
      "keep": {
        "css": "[data-slot=\"bottom-nav\"] { --au-app-shell-nav-ink-muted: var(--au-app-shell-nav-ink, var(--au-ink-2)); }"
      },
      "design": ["navigation", "colour"]
    },
    {
      "components": ["bottom-nav"],
      "look": "changed",
      "was": "A line slid to the current cell of the bottom bar.",
      "now": "A pill stands behind its icon.",
      "keep": {
        "manual": "`navMark=\"bar\"` on the AppShell draws the line again, but in the sidebar, the rail and the top links too: use it only where that is wanted."
      },
      "design": ["navigation", "layout"]
    },
    {
      "components": ["bottom-nav"],
      "look": "changed",
      "was": "The centre action of the bottom bar was a 58 px circle in the primary tint, 19 px above the bar.",
      "now": "It is a 56 px circle in the primary button's fill, 20 px above the bar.",
      "keep": {
        "manual": "On `[data-slot=\"bottom-nav\"]` set `--au-bottom-nav-action-size: 3.625rem`, `--au-bottom-nav-action-lift: calc((56px - 3.625rem) / 2 + 3.625rem / 3)`, `--au-bottom-nav-action-fill: var(--au-primary-tint)`, `--au-bottom-nav-action-ink: var(--au-primary-on-tint)` and `--au-bottom-nav-action-elevation: inset 0 0 0 1px var(--au-primary-edge, transparent), 0 0 0 4px var(--_surface), 0 2px 6px -1px color-mix(in oklab, var(--au-ink-1) 22%, transparent), 0 6px 16px -6px color-mix(in oklab, var(--au-ink-1) 18%, transparent)`. Only its icon stays at 24 px instead of 20."
      },
      "design": ["navigation", "buttons"]
    },
    {
      "components": ["page-header"],
      "look": "changed",
      "was": "PageHeader left 1.5rem under itself at every width.",
      "now": "On a page from 48rem it leaves 2rem.",
      "keep": {
        "css": ":root { --au-page-header-gap: 1.5rem; }"
      },
      "design": ["layout"]
    },
    {
      "components": ["_shared", "nav"],
      "look": "same",
      "why": "The page column reads the room above the page from the frame, and the navigation got a type for its mark."
    }
  ]
}
```

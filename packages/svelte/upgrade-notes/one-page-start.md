# Behind a navigation every page starts on one edge

- In an AppShell with `pageAnchor="rail"` (the default beside a navigation) or `"anchored"`, a form, a list, a record and a workspace start on the same edge, and the top bar's start, the notice and a pinned StickyActionBar with them. The free room before a page is what a page of the `list` width would have in the middle, at most `--au-page-gutter-max` (8rem). A page's own width moves its end only: a form no longer stands further in than a list, and a page too wide for the frame ends as far before its end as it starts after its beginning. `pageAnchor="centred"`, a page without a shell and a frame of the app's own stay as they are.
- `--au-page-width-anchor` on `:root` names another width for that start, in an app whose main width is not `list`.
- PageHeader: from a 30rem header the title stands on the line it has without actions, and the actions are centred on it. Before, a button beside it moved it down by 7 px. A description or facts under the title and the page below come up with it, by up to 14 px. This holds for a header that is the first part of a `PageShell` or has a back link or a trail, without a `leading` part and without a control in `trailing`.
- PageShell: the first entry of a local navigation stands on the line of the title beside it, where the title is the page's first line and has no `leading` part. Under a back link or a trail the title stands lower, as before; the entry stands 5 px higher there too, 7 px on a touch screen.
- A `PageShell` in a box inside such a shell, such as a pane, takes this start from the box's own width: a form there no longer stands in its middle.
- PageShell: a local navigation is held where it stands at the top of the page, 24px under the bar at most. Before, it was held at 24px also where the page starts higher: with `frame="blend"`, and with a `--au-page-top` below about 29px.
- A page wider than the frame less that room on both sides gets narrower. Beside the usual start that is `wide`, `full` and a page with a side pane; with a `--au-page-width-anchor` below the list width, or a `--au-page-gutter-max` above 8rem, a list too.
- Find: `grep -rnE "page-gutter-max|page-width-(form|list|wide|full)|page-room-(start|end)|page-top|page-shell-(column|nav-area)|page-header-(title|title-row|actions)" src`, and `grep -rn -A6 "<PageShell" src` for a page with a margin or a padding of its own (`ms-*`, `-ms-*`, `ps-*`, `mx-*`) that brings a form or a settings page to the edge of the others. `grep -rn -A6 "<PageHeader" src` finds a header with a margin that lifts its title (`-mt-*`).
- Do: take such a correction out: with it the page now stands before the edge, or the title too high. Leave a cap (`max-w-*`) that only shapes the content. Where most pages of the app have another width than `list`, set `--au-page-width-anchor` to it.
- Check: a list, a form and a page with a local navigation at 1024, 1440 and 1920 px: titles on one edge, the title in the bar over them; then a page with a button beside its title.

```json aurora-entry
{
  "changes": [
    {
      "components": ["_shared", "app-shell"],
      "look": "changed",
      "was": "Beside a navigation each page took the free room before it from its own width, so a form started up to 8rem further in than a list, and a wide page filled the frame.",
      "now": "Every page starts on one edge, worked out from the list width, and a page too wide for the frame keeps the same room at its end.",
      "keep": {
        "css": "[data-slot=\"app-shell\"][data-slot][data-page-anchor][data-navigation] { --_page-line: initial; }"
      },
      "story": "components-page-frames-pageshell--in-shell-custom",
      "design": ["layout"]
    },
    {
      "components": ["page-header"],
      "look": "changed",
      "was": "Actions beside the title made its line as tall as a button and moved the title 7 px down.",
      "now": "The title keeps the line it has alone, and the actions are centred on it.",
      "keep": {
        "css": "[data-slot=\"page-header\"][data-slot] [data-slot=\"page-header-title-row\"][data-slot] { --_rise: 0px; }"
      },
      "story": "components-page-frames-pageshell--in-shell",
      "design": ["layout"]
    },
    {
      "components": ["_shared"],
      "look": "changed",
      "was": "The first entry of a PageShell's local navigation stood 5 px lower than the page's title beside it, and with `frame=\"blend\"` 13 px.",
      "now": "Both stand on one line where the title is the page's first line.",
      "keep": {
        "css": [
          "[data-page-shell][data-nav] > [data-slot=\"page-shell-column\"][data-slot] > [data-slot=\"page-shell-nav-area\"][data-slot]:has(> [data-slot=\"page-shell-nav\"] > .side-nav:first-child > [data-slot=\"side-nav-list\"] > .side-nav-item:first-child) { margin-block-start: 0; }",
          "[data-page-shell][data-nav] > [data-slot=\"page-shell-column\"][data-slot] > [data-slot=\"page-shell-nav-area\"][data-slot][data-slot] { inset-block-start: calc(var(--au-app-shell-inset-top, 0px) + max(1rem, var(--au-pinned-fade, 24px))); }"
        ]
      },
      "story": "components-page-frames-pageshell--states",
      "design": ["layout", "navigation"]
    }
  ]
}
```

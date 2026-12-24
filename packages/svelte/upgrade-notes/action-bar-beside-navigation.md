# A pinned StickyActionBar starts beside the navigation and ends on the page's column

- Inside an `AppShell` the bar starts where the rail or the sidebar ends. Before, its box ran from edge
  to edge and painted over the foot of the navigation, and with the links in the top bar its actions
  were set in by a sidebar that is not there.
- Inside a `PageShell` its gutter is the page's (1rem, 1.5rem from 40rem, 2rem from 64rem), so the last
  action ends where the content ends while the column fills the page. Before, it was 1rem at every
  width. On a phone nothing changes.
- In an app with a sidebar of its own the bar starts at `--sidebar-w-collapsed` from `md` and at
  `--sidebar-w` from `lg`, as before; now its fill starts there too.
- Find: `grep -rn "<StickyActionBar" src`, and `grep -rnE "sidebar-w(-collapsed)?:" src` for widths set
  to clear the shell's navigation.
- Do: drop `--sidebar-w` and `--sidebar-w-collapsed` where they were only set to move the bar inside an
  `AppShell`; they no longer reach it there. Drop a `ps-*` or `md:ps-*` class that cleared the navigation.
- Check: a page with a pinned bar at 700, 820 and 1280 px, down to the last item of the navigation.

```json aurora-entry
{
  "changes": [
    {
      "components": ["sticky-action-bar"],
      "look": "changed",
      "was": "A pinned StickyActionBar covered the foot of the shell's rail or sidebar.",
      "now": "It starts beside the navigation, and at the window's edge where there is none.",
      "keep": {
        "none": "defect",
        "why": "Links of the navigation could not be seen or reached."
      },
      "story": "components-page-frames-stickyactionbar--in-app-shell",
      "design": ["layout", "navigation"]
    },
    {
      "components": ["sticky-action-bar"],
      "look": "changed",
      "was": "The bar's gutter was 1rem at every width, so its last action ended beside the page's column.",
      "now": "Its gutter is the page's, and its last action ends where the content ends.",
      "keep": {
        "css": "[data-slot=\"sticky-action-bar\"] { --au-page-pad: 1rem; }"
      },
      "story": "components-page-frames-stickyactionbar--in-app-shell",
      "design": ["layout"]
    }
  ]
}
```

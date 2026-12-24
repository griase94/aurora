# A pinned StickyActionBar starts beside the navigation and ends on the page's column

- Inside an `AppShell` the bar starts where the rail or the sidebar ends. Before, its box ran from edge
  to edge and painted over the foot of the navigation, and with the links in the top bar its actions
  were set in by a sidebar that is not there.
- That holds for `desktop="inset"` at every width from 40rem and for `desktop="static"` with a `staticFrom`
  of its own, from there up to the width at which the bar becomes a row of the page.
- Inside a `PageShell` its gutter is the page's (1rem, 1.5rem from 40rem, 2rem from 64rem), so the last
  action ends where the content ends while the column fills the page. Before, it was 1rem at every
  width. Below a 40rem page nothing changes.
- In an app with a sidebar of its own nothing changes but the gutter: the bar's content clears
  `--sidebar-w-collapsed` from `md` and `--sidebar-w` from `lg`.
- Find: `grep -rn "<StickyActionBar" src`, and `grep -rnE "sidebar-w(-collapsed)?:" src` for widths set
  to clear the shell's navigation.
- Do: drop `--sidebar-w` and `--sidebar-w-collapsed` where they were only set to move the bar inside an
  `AppShell`; once the shell has measured itself they no longer reach it. Drop a `ps-*` or `md:ps-*`
  class that cleared the navigation. A preview frame that holds a bar on a page inside an `AppShell`
  and set these widths to 0 sets `--au-app-shell-inset-start: 0px` instead.
- Check: a page with a pinned bar at 700, 820, 1024 and 1280 px, down to the last item of the navigation.

```json aurora-entry
{
  "changes": [
    {
      "components": ["sticky-action-bar"],
      "look": "changed",
      "was": "A pinned StickyActionBar, inset or static up to a staticFrom, covered the foot of the shell's rail or sidebar.",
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

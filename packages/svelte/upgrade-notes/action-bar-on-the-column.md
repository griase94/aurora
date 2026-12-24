# A pinned StickyActionBar keeps its actions on the page's column

- Inside a `PageShell` that is narrower than its window, the last action ends where the page's content ends.
  Before, it stood at the window's edge: far from a form of 40rem on a desktop, and further on a wide screen.
  The bar itself still spans the window, and on a page that fills its window nothing changes.
- A `PageShell` publishes the free room beside its column as `--au-page-room-start` and `--au-page-room-end`,
  for a part of your own that spans the window.
- Find: `grep -rn "<StickyActionBar" src`, and wrappers inside a bar that hold its content to the page
  (`grep -rnE "max-w-|mx-auto" src` near them).
- Do: take such a wrapper out; the bar does it.
- Check: a form page and a list page with a pinned bar at 1280, 1920 and 3440 px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["sticky-action-bar"],
      "look": "changed",
      "was": "On a page narrower than its window the actions of a pinned StickyActionBar ended at the window's edge.",
      "now": "They end where the page's content ends.",
      "keep": {
        "css": "[data-slot=\"sticky-action-bar\"] { --au-page-room-start: 0px; --au-page-room-end: 0px; }"
      },
      "story": "components-page-frames-stickyactionbar--in-app-shell",
      "design": ["layout"]
    },
    {
      "components": ["page-shell", "_shared"],
      "look": "same",
      "why": "It publishes the free room beside its column as two lengths; nothing in it reads them."
    }
  ]
}
```

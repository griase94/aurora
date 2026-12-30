# A pinned StickyActionBar keeps its actions on the page's column

- Inside a `PageShell` that is narrower than its window, the last action ends where the page's content ends.
  Before, it stood at the window's edge: far from a form of 40rem on a desktop, and further on a wide screen.
  The bar itself still spans the window, and on a page that fills its window nothing changes.
- On a page with a side pane or a local navigation the actions keep to the content between them: a form's
  button ends under the form, not under the pane.
- A `PageShell` publishes the free room beside its content as `--au-page-room-start` and `--au-page-room-end`,
  for a part of your own that spans the window.
- Find: `grep -rn -A6 "<StickyActionBar" src`. Look for a wrapper inside a bar that holds its content to the page
  (`max-w-*`, `mx-auto`), and for a bar that does it on its own box (`max-w-*`, `mx-auto`, `ps-*`, `pe-*`, `px-*` in its `class`).
- Do: take both out where the bar is pinned inside a `PageShell`; there it does it itself. A pinned bar capped on its own
  box would add the free room to its cap, and the actions would have no space left. Keep a cap that shapes a static row, or a
  bar in a frame of your own. For another gutter set `--au-page-pad` on the bar.
- Check: a form page, a list page and a page with a side pane, each with a pinned bar, at 1280, 1920 and 3440 px.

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
      "why": "It publishes the free room beside its content as two lengths; nothing in it reads them."
    }
  ]
}
```

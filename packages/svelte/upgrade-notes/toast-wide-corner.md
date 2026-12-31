# On a very wide window a toast stands in the top end corner

- From a 2240 px window a toast stands in the window's top end corner, 24 px in, under AppShell's
  top bar. It stood at the bottom, beside the page where the window was much wider than that.
- It stays in the bottom end corner where the `PageShell` column runs on into the top one, since a
  page's main button stands there. The first toast decides; the stack keeps its corner until the
  last one has left, unless the next page reaches under it.
- Below 2240 px a toast stands in the bottom end corner as before, also beside a narrow form page
  in a window from about 2060 px, where it had moved next to the page.
- A Toaster with a `position` keeps that corner of the window at every width; an end corner no
  longer moves beside the page. `anchor` is deprecated: it still works and goes in a cleanup release.
- A `top-end` or `top-center` you set stands under AppShell's top bar and the banners; it lay on them.
- Find: `grep -rnE -A6 "<Toaster" src`, and `grep -rn "Toaster" src` for one behind a wrapper.
- Do: remove `anchor` for the new place, also where an earlier upgrade wrote `anchor="window"` to
  keep the corner: `aurora-upgrade take toast-placement.1`, then `take toast-wide-corner.1`. For the
  bottom corner at every width write `position="bottom-end"`. An app with a top bar of its own
  sets `--au-toast-inset-top` to the bar's height; without a `PageShell` the stack cannot see the
  page, so look at what stands in the corner.
- In a test: from 2240 px the list has `data-y-position="top"`, where the page leaves the corner free and the
  Toaster has no `position` or `anchor`.
- Check: raise a toast at 1440 and at 3440 on the page with the widest content.

```json aurora-entry
{
  "changes": [
    {
      "components": ["toast"],
      "look": "changed",
      "was": "A toast stood at the bottom end; on a window much wider than the page right beside the page.",
      "now": "From a 2240 px window it stands in the window's top end corner where the page leaves that free, else and below in the bottom end corner.",
      "keep": {
        "prop": {
          "component": "Toaster",
          "name": "anchor",
          "value": "page"
        }
      },
      "story": "components-feedback-toast--beside-the-page",
      "design": ["overlays", "layout"]
    },
    {
      "components": ["toast"],
      "look": "changed",
      "was": "A Toaster set to a top corner drew its toasts over AppShell's top bar and banners.",
      "now": "They stand 24 px under them.",
      "keep": {
        "none": "defect",
        "why": "The toast covered the bar's own actions."
      },
      "design": ["overlays"]
    }
  ]
}
```

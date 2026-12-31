# On a very wide window a toast stands in the top end corner

- From a 2240 px window a toast now stands in the window's top end corner, 24 px in, under
  AppShell's top bar. It used to stand at the bottom beside the page. Below 2240 px nothing moves,
  and the stack stays at the bottom end where the `PageShell` column runs on into the corner (a
  page's main button stands there) and over a full-screen dialog.
- A Toaster with a `position` keeps that corner of the window at every width; an end corner no
  longer moves beside the page. `anchor` is deprecated: it still works and goes in a cleanup release.
- A `top-end` or `top-center` you set stands under AppShell's top bar and the banners; it lay on them.
- Find: `grep -rnE -A6 "<Toaster" src`, and `grep -rn "Toaster" src` for one behind a wrapper.
- Do: remove `anchor` for the new place. For the corner that `anchor="window"` kept, write
  `position="bottom-end"`. An app with a top bar of its own sets `--au-toast-inset-top` to the
  bar's height; without a `PageShell` the stack cannot see the page, so look at what stands in
  the corner.
- In a test: from 2240 px the list has `data-y-position="top"`.
- Check: raise a toast at 1440 and at 3440 on the page with the widest content.

```json aurora-entry
{
  "changes": [
    {
      "components": ["toast"],
      "look": "changed",
      "was": "On a window much wider than the page a toast stood at the bottom, right beside the page.",
      "now": "From a 2240 px window it stands in the window's top end corner, where the page leaves that free.",
      "keep": {
        "prop": {
          "component": "Toaster",
          "name": "anchor",
          "value": "page"
        }
      },
      "story": "components-feedback-toast--wide-window",
      "design": ["overlays", "layout"]
    },
    {
      "components": ["toast"],
      "look": "changed",
      "was": "A Toaster set to a top corner drew its toasts over AppShell's top bar and banners.",
      "now": "They stand 24 px under them.",
      "keep": {
        "css": "[data-slot=\"toaster\"] { --au-toast-inset-top: 0px; }"
      },
      "design": ["overlays"]
    }
  ],
  "do": [
    {
      "find": "<Toaster\\b[^>]{0,2000}\\sanchor=",
      "what": "Remove `anchor` for the new default place, or write the `position` you want; `anchor` is deprecated."
    }
  ]
}
```

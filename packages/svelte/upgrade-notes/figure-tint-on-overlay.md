# In Dark the ground of a balance or a chart on an overlay lies below it too

- In Dark the grounds of a balance and of a chart (`--au-figure-negative-tint`, `--au-figure-positive-tint`, `--au-chart-negative-tint`,
  `--au-chart-positive-tint`) had the lightness of a dialog, a sheet or a menu, so a chip or an area with one of them was told apart from the
  overlay by its hue alone. On an overlay they are a darker step of the same colour now, like every other tint. Light does
  not change, nor does Dark on a page or on a card of the page. Text on them gains contrast.
  The note `tint-on-overlay` of the release before says that these grounds stay as they are there: that no longer holds.
- A part with `data-aurora-plane="custom"` takes its own `--au-plane-well` for them too: half of that share of black, as the other tints take all of it.
- Aurora's components do not use these grounds. Nothing to do if the app and its tests do not either. Find:
  `grep -rnE "(figure|chart)-.*-tint" src tests`; it finds a name put together in the code too (`bg-figure-${sign}-tint`). A hit in an overlay
  looks different now; look at it in Dark.
- An app that sets one of them itself (`--au-figure-negative-tint: …`) set it for its overlays too until now. They compute the role again,
  in Light too, so the app's colour is lost there. Do: name the overlays in the selector and give both modes in one value,
  `[data-aurora-brand], [data-aurora-plane] { --au-figure-negative-tint: light-dark(<light>, <dark>); }`.
- A test that reads one of these colours inside an overlay in Dark finds another one. In Dark on a page or a card the pixels are
  the same, but `getComputedStyle` writes the colour as `oklab(…)` and no longer as `rgb(…)`. Find:
  `grep -rnE -A6 "getComputedStyle|toHaveCSS" src tests | grep -iE "background|61, ?40, ?54|18, ?58, ?44|-tint"`.
- `aurora-context` computes a mix with `calc(<percentage> * <number>)` now. An app whose map of its design document has `--au-figure-*`,
  `--au-chart-*` or `--au-field-*` is told once that they have other values; of the fields nothing changed. Do: read the section
  again, then `pnpm exec aurora-context read "<section>"`.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "In Dark the ground of a balance or a chart had the lightness of the overlay it lies on.",
      "now": "It lies below the overlay, in its own hue, as deep as the other tints.",
      "keep": {
        "css": ":is([data-aurora-plane=\"overlay\"], [data-aurora-plane=\"custom\"]), :is([data-aurora-plane=\"overlay\"], [data-aurora-plane=\"custom\"]) :is([data-aurora-brand], [data-theme]):not([data-aurora-plane]) { --au-chart-negative-tint: light-dark(color-mix(in srgb, var(--au-chart-negative) 10.5%, var(--au-surface-raised)), var(--au-ref-chart-negative-ground)); --au-chart-positive-tint: light-dark(color-mix(in srgb, var(--au-chart-positive) 10%, var(--au-surface-raised)), var(--au-ref-chart-positive-ground)); }",
        "hooks": ["--au-chart-negative-tint", "--au-chart-positive-tint"]
      },
      "story": "foundations-theming-and-brands--tints-on-an-overlay",
      "design": ["colour", "overlays"]
    }
  ]
}
```

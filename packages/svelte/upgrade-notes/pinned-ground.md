# A pinned bar inside a dialog, sheet or popover has that surface's colour

- `FormFooter` with `sticky`, `STICKY_FOOTER` and every `chrome-pinned` bar now take the colour of
  the overlay they stand in. Before, a form footer showed the page's colour there, on Dark clearly
  darker than the dialog around it. On a page nothing changes.
- Find: `grep -rnE "au-pinned-fill|STICKY_FOOTER|chrome-pinned" src`.
- Do: remove a `--au-pinned-fill` that was only there to match a dialog or a sheet, together with
  a colour token made for it. An opaque one you leave in place still wins, and looks as before.
- Do: remove a `bg-*` class that gave such a bar the dialog's colour. On Dark the surface's step
  now lies over it, so a colour mixed by hand turns out too light.
- A bar that is meant to be see-through inside an overlay sets `--au-pinned-lift: 0 0 transparent`
  beside its transparent fill.
- A surface of your own with a pinned bar in it says what it paints: `--au-pinned-ground` for its
  colour and, where it wears an elevation shadow, `--au-pinned-lift` for the step of that level
  (`var(--elev-4-surface)`). `--au-pinned-fill` stays the way for one bar to name a colour.
- A bar with `pinned-fade-above` or `pinned-fade-below` is a stacking context while its fade shows,
  as a sticky or fixed one always was. Only a bar that is merely `relative` and opens a menu out of
  itself without a portal needs a `z-index` of its own.
- A test that expects `box-shadow: none` on a pinned bar finds transparent layers instead.
- Check: a dialog and a sheet with a sticky form footer, on Dark, scrolled halfway.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "FormFooter",
        "styles"
      ],
      "look": "changed",
      "was": "A pinned bar inside a dialog, sheet or popover had the page's colour, on Dark clearly darker than the surface around it.",
      "now": "It has the colour of the surface it stands in; on a page nothing changes.",
      "keep": {
        "none": "defect",
        "why": "The bar looked like a hole in the dialog. One bar can still name a colour of its own with `--au-pinned-fill`."
      },
      "design": [
        "overlays",
        "forms",
        "colour"
      ]
    }
  ]
}
```

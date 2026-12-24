# The tint of a chosen thing is a touch lighter in a generated brand

- In a brand made with `createBrand`, the quiet ground behind a chosen tab, navigation entry, quick
  pick, option card or radio card was mixed from the button's fill. In Light, many mid-tone colours
  left the label on it just under the 4.5:1 that text needs. It now mixes from the source the brand
  tint already has, which `createBrand` solves for the ink on it. The ink itself does not move.
- The default brand looks as before, and so does a brand written by hand. For a hand-written brand
  `checkContrast` now also measures the chosen ink, its muted sub-label, the
  chosen edge and the focus ring on this ground, so a brand that passed can report a pair it always
  missed.
- Do: write the brand's stylesheet again with `createBrand`; until then the ground stays as it was. If a hand-written brand reports
  `--au-selected-text` on `--au-selected-tint`, set `--au-selected-tint-source` to a lighter step
  of the brand colour in Light, or to `var(--au-primary-tint-source)`.
- Check: a chosen tab and the current navigation entry, in Light.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "In a generated brand the ground of a chosen thing was mixed from the button's fill, and its label could measure just under 4.5:1 in Light.",
      "now": "It is mixed from the brand tint's source and a touch lighter, and the label holds 4.5:1.",
      "keep": {
        "css": ":root { --au-selected-tint-source: var(--au-selected); }"
      },
      "design": ["colour", "navigation"]
    }
  ],
  "regenerate": ["brand-css"]
}
```

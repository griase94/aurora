# The tint of a chosen thing has a source of its own in a generated brand

- In a brand made with `createBrand`, the quiet ground behind a chosen tab, navigation entry, quick
  pick, option card or radio card was mixed from the button's fill. In Light, many mid-tone colours
  left the label on it just under the 4.5:1 that text needs, and in Dark some dark ones the muted
  sub-label. It now mixes from the source the brand tint already has, which `createBrand` solves for
  the ink on it.
- In Light the ground is a touch lighter. In Dark it is as dark as the brand tint: for a pale brand
  colour that is clearly quieter than before, for the others hardly.
- Where the brand tint is hardly told apart from a row under a pointer, the ground is a step deeper, per
  mode: further on the brand's own ramp (a dusty blue, a teal in Dark), and from `--au-ink-3` in a
  brand made from a grey, or from a colour with hardly any hue such as slate or sage. From a mid grey,
  as in the shipped `neutral` brand, it stands off such a row more clearly than before, in Dark above
  all. In some of these brands the brand's text ink is a touch darker in Light, and the brand tint
  shifts by a hair, so that ink holds 4.5:1 on both.
- The default brand looks as before, and so does a brand written by hand. The shipped `neutral` brand
  moves with the upgrade. For a hand-written brand `checkContrast` now also measures the chosen ink,
  its muted sub-label, the chosen edge and the focus ring on this ground, so a brand that passed can
  report a pair it always missed.
- Do: write the brand's stylesheet again with `createBrand`; until then the ground stays as it was.
  If a hand-written brand reports `--au-selected-text` on `--au-selected-tint`, set
  `--au-selected-tint-source` to a lighter step of the brand colour in Light, or to
  `var(--au-primary-tint-source)`.
- Decide: where an app sets a `--au-selected` of its own over a generated brand, the ground no longer
  follows it. Set `--au-selected-tint-source: var(--au-selected)` beside it.
- Check: a chosen tab and the current navigation entry, in Light and in Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "In a generated brand the ground of a chosen thing was mixed from the button's fill, and text on it could measure just under 4.5:1.",
      "now": "It is mixed from the brand tint's source, for most brands a touch lighter in Light and quieter in Dark, and deeper where a row under a pointer looked the same; text on it holds 4.5:1.",
      "keep": {
        "manual": "Write `--au-selected-tint-source: var(--au-selected)` into the generated rule of the brand, or in a rule for the same `data-aurora-brand` after it: that sheet is outside the layers, so a value on `:root` does not reach it.",
        "find": "\\bcreateBrand\\b|\\bdata-aurora-brand\\b|\\bauroraBrand\\b|\\bbrands/neutral\\b|--au-primary-text\\s*:|(?<![\\w-])brand\\s*[=:]|[{,]\\s*brand\\s*[,}]"
      },
      "design": ["colour", "navigation"]
    }
  ],
  "regenerate": ["brand-css"]
}
```

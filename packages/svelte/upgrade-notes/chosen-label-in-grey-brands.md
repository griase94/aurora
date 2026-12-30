# In a grey brand the chosen label is the strongest one

- In a brand made with `createBrand` from a grey, or from a colour with hardly any hue such as slate or
  sage, the label of a chosen tab, segment, navigation entry or quick pick, and of a set filter in the
  query row, stood in the brand's own text ink.
  That ink is a mid grey, so the chosen label was paler than the labels beside it and looked switched
  off. It now stands in the text ink of headings, `--au-ink-1`, in the mode where the brand's ink has
  hardly any hue: a pale pink keeps its red label in Light.
- The shipped `neutral` brand moves with the upgrade. The default brand, a brand whose text ink has a
  hue that shows and a brand written by hand look as before.
- With `navMark="ink"` the icon of the current item wore the brand's fill, in a grey brand the palest icon
  of the list. It wears the ink of a chosen label now, `--au-selected-text`. In the default brand that is a
  slightly deeper pink in Light (`#d6116f`, now `#c71e6e`); Dark does not change.
- Do: write the brand's stylesheet again with `createBrand`; until then its chosen label stays as it
  was.
- Decide: a brand that wants its own grey on the chosen label sets
  `--au-selected-text: var(--au-primary-text)`.
- `--au-selected-text` is now a slot a brand fills, with its name and its default. A generated
  stylesheet names it for every brand, and it stands outside the layers: a value an app sets in a
  layer, or on `:root` while the brand stands on `<body>`, loses once that sheet is written again.
  Find: `grep -rn "au-selected-text" src`. Do: move the value into the brand's rule, or into a rule for
  the same `data-aurora-brand` after it.
- The chosen segment of a SegmentedControl and of segmented Tabs read `--primary-text`; it now reads
  `--au-selected-text`, like the other chosen labels. Both are the same colour unless an app sets one
  of them. Find: `grep -rnE "\-\-(au-)?primary-text *:" src`. Decide: `--segment-on-ink` sets the
  segment's label alone.
- Check: tabs, segmented controls, the navigation, the quick picks of a date field and a set filter in the grey brand, in
  Light and in Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens", "list-query", "segmented-control", "tabs"],
      "look": "changed",
      "was": "In a grey brand the label of a chosen tab, segment, navigation entry, quick pick or set filter was a mid grey, paler than the labels beside it.",
      "now": "It is the strongest ink of the page, so the chosen one reads first.",
      "keep": {
        "manual": "Write `--au-selected-text: var(--au-primary-text)` into the generated rule of the brand, or in a rule for the same `data-aurora-brand` after it: that sheet is outside the layers, so a value on `:root` does not reach it.",
        "find": "\\bcreateBrand\\b|\\bdata-aurora-brand\\b|\\bauroraBrand\\b|\\bbrands/neutral\\b|--au-primary-text\\s*:|(?<![\\w-])brand\\s*[=:]|[{,]\\s*brand\\s*[,}]"
      },
      "design": ["colour", "navigation"]
    },
    {
      "components": ["side-nav", "bottom-nav"],
      "look": "changed",
      "was": "With `navMark=\"ink\"` the icon of the current item wore the brand's fill, in a grey brand paler than the icons beside it.",
      "now": "It wears the ink of a chosen label, in a grey brand the strongest ink of the page.",
      "keep": {
        "css": ":root { --au-app-shell-nav-indicator: var(--au-current-indicator); }"
      },
      "design": ["colour", "navigation"]
    }
  ],
  "regenerate": ["brand-css"]
}
```

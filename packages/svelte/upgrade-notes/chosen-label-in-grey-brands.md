# In a grey brand the chosen label is the strongest one

- In a brand made with `createBrand` from a grey, or from a colour with hardly any hue, the label of a
  chosen tab, navigation entry or quick pick stood in the brand's own text ink. That ink is a mid
  grey, so the chosen label was paler than the labels beside it and looked switched off. It now
  stands in the text ink of headings, `--au-ink-1`.
- The shipped `neutral` brand moves with the upgrade. The default brand, a brand with a colour that
  shows and a brand written by hand look as before.
- Do: write the brand's stylesheet again with `createBrand`; until then its chosen label stays as it
  was.
- Decide: a brand that wants its own grey on the chosen label sets
  `--au-selected-text: var(--au-primary-text)`.
- `--au-selected-text` is now a slot a brand fills. It keeps its name, its default and its place in
  every stylesheet an app imports.
- Check: tabs, the navigation and the quick picks of a date field in the grey brand, in Light and in
  Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "In a grey brand the label of a chosen tab, navigation entry or quick pick was a mid grey, paler than the labels beside it.",
      "now": "It is the strongest ink of the page, so the chosen one reads first.",
      "keep": {
        "manual": "Write `--au-selected-text: var(--au-primary-text)` into the generated rule of the brand, or in a rule for the same `data-aurora-brand` after it: that sheet is outside the layers, so a value on `:root` does not reach it."
      },
      "design": ["colour", "navigation"]
    }
  ],
  "regenerate": ["brand-css"]
}
```

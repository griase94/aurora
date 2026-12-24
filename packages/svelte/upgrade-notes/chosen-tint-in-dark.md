# In Dark a chosen thing wears the brand's tint, not a brown one

- In the default brand, the quiet ground behind a chosen tab, navigation entry, quick pick, option card or radio card was mixed
  from the button's pink in Dark. So dark, that pink turns to a red-brown, next to the ground of an error. It mixes from the
  source of the brand tint now, as in every brand made with `createBrand`, and leans to plum. Light does not change.
- Text on it keeps its contrast: the chosen label 5.8:1, muted text 5.3:1.
- A brand of your own does not change. An app that sets `--au-selected` over the default brand sets
  `--au-selected-tint-source: var(--au-selected)` beside it, or its chosen ground stays plum in Dark.
- Find: `grep -rnE "au-selected(-tint)?\b" src`.
- Check in Dark: the current navigation entry, a chosen option card, and one beside an error message.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "In Dark the ground of a chosen thing was a red-brown (#381f26 on a card), close to an error's.",
      "now": "It is the brand's tint, a dark plum (#37202f).",
      "keep": {
        "css": ":root, [data-aurora-brand], [data-theme] { --au-selected-tint-source: var(--au-selected); }"
      },
      "story": "components-choice-optiongrid--all-variants",
      "design": ["colour", "navigation"]
    }
  ]
}
```

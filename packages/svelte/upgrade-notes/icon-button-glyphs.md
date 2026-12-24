# The glyph in an IconButton has the size its step names

- The glyph is 20 px at `md`, 24 px at `lg` and 28 px at `xl`, as documented; Button's rule for its own icons won before, and
  it stood at 16, 20 and 24 px. The button's box does not change, and `sm` stays at 16 px.
- Find: `grep -rn "<IconButton" src`, and rules of your own that size its glyph (`grep -rn "icon-button" src`).
- Do: take out a rule that only made up for the small glyph.
- Check: a page header, a toolbar and a table row with an IconButton, at 390 and 1440 px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["icon-button"],
      "look": "changed",
      "was": "The glyph was 16px at md, 20px at lg and 24px at xl.",
      "now": "It is 20px at md, 24px at lg and 28px at xl.",
      "keep": {
        "css": "[data-slot=\"icon-button\"]:not([data-button-size=\"sm\"]) svg { inline-size: 1rem; block-size: 1rem; } [data-slot=\"icon-button\"][data-button-size=\"lg\"] svg { inline-size: 1.25rem; block-size: 1.25rem; } [data-slot=\"icon-button\"][data-button-size=\"xl\"] svg { inline-size: 1.5rem; block-size: 1.5rem; }"
      },
      "design": ["buttons"]
    }
  ]
}
```

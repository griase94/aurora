# The glyph in an IconButton has the size its step names

- The glyph is 20 px at `md`, 24 px at `lg` and 28 px at `xl`, as documented; Button's rule for its own icons won before, and
  it stood at 16, 20 and 24 px. The button's box does not change, and `sm` stays at 16 px.
- Find: `grep -rn "<IconButton" src`, and rules of your own that size its glyph (`grep -rn "icon-button" src`).
- Do: take out a rule that only made up for the small glyph.
- An icon component of your own that carries a `size-*` class on its `svg` keeps that size now, as in a Button. The step's
  size won before. Take the class out if the glyph should follow the step.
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
        "manual": "In the app's own stylesheet, outside any layer, set `inline-size` and `block-size` on the `svg` in `[data-slot=\"icon-button\"]`: `1rem` for `[data-button-size=\"md\"]`, `1.25rem` for `[data-button-size=\"lg\"]`, `1.5rem` for `[data-button-size=\"xl\"]`."
      },
      "design": ["buttons"]
    }
  ]
}
```

# `data-field-style` no longer moves buttons

- `data-field-style="crisp"` and `"flat"` still set the edge of whatever reads the field edge
  (fields, radio cards). The secondary Button and the toolbar buttons (at half strength)
  followed them while they read the field edge. Since the `edges` axis they read
  `--au-button-edge`, so inside such a subtree a button keeps the edge of `data-aurora-edges`
  and can differ from the fields beside it. Pills never followed.
- Find: `grep -rn "data-field-style" src`.
- Do: replace it on the same element, `data-aurora-edges="strong"` for `crisp` and
  `data-aurora-edges="quiet"` for `flat`. They are close, not identical, and move fields,
  buttons and pills together. Remove `data-field-style`: left beside the axis it still sets
  the fields. Both presets are deprecated.
- Check: a form and a toolbar inside the subtree, in Light and Dark: one line strength per
  row.

```json aurora-entry
{
  "do": [
    {
      "find": "data-field-style|\\bdataset\\.fieldStyle\\b",
      "what": "Replace it on the same element: data-aurora-edges=\"strong\" for crisp, data-aurora-edges=\"quiet\" for flat."
    }
  ]
}
```

# A text longer than its field ends in an ellipsis

- `Input`, `EmailField`, `SmartField` and the town of `PostcodeCity`: a value longer than its field ends in "…" while the
  field has no focus; it was cut in the middle of a letter. With the focus the field scrolls as before. `NumberField`,
  `MoneyField`, `AmountField`, `IbanField` and a large date have their own way to show a figure whole; an amount or a date
  in a plain `Input` ends in "…" too, where it was cut without a sign.
- `FIELD_CLASS` and `FIELD_SURFACE` carry the rule for an app's own inputs.
- Check: names, streets and purposes in two columns on a phone, read-only and disabled forms.

```json aurora-entry
{
  "changes": [
    {
      "components": ["field-class", "input", "smart-field", "email-field"],
      "look": "changed",
      "was": "A text longer than its field was cut in the middle of a letter.",
      "now": "It ends in an ellipsis until the field has the focus.",
      "keep": {
        "none": "defect",
        "why": "Half a letter at the edge of a field reads as a fault of the page."
      },
      "design": ["fields"]
    }
  ]
}
```

# A hint can stay beside the error

- `keepHint` on `FieldGroup`, `MoneyField`, `DateField`, `EmailField`, `IbanField`, `PostcodeCity`,
  `SmartField` and `TimeField`: the hint stays while the field shows an error, which then stands below it. For a hint
  that says how to fill the field in ("Eight characters or more"). `Field.Root` has had it as
  `keepDescription`. A `DateField` with `engine="mask"` does not read it: set it on the `FieldGroup` around, where the
  field's own error then stands above the hint.
  - Find: hints that say how, `grep -rnE "(hint|description)=" src`. Do: `keepHint` on those fields.
- `keepHint` on `AuroraRoot` (or in `provideAurora`) keeps the hint of every field; a field's own prop
  goes first.
- Nothing changes where neither is set: an error takes the hint's place.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "_shared",
        "aurora-root",
        "date-field",
        "email-field",
        "field",
        "field-group",
        "iban-field",
        "money-field",
        "postcode-city",
        "smart-field",
        "time-field"
      ],
      "look": "same",
      "why": "A new prop and an app-wide setting, both unset by default."
    }
  ]
}
```

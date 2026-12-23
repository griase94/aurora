# A stored value is not questioned with `seededCheck={false}`

- With `seededCheck` off, a smart field says nothing about a value it was handed: not the
  check, and now not a question either ("Unknown ending … Is it right?", "Did you mean …?").
  Both come back with the person's own edit. A value that cannot be sent is a problem as before.
- `PostcodeCity` follows as a pair: an unknown code is not asked about until the code is edited,
  and whether code and town fit not until one of them is. An empty town is still filled.
- Such a value counts as done: a button with `chargeFor` is full, and the one stop before sending
  a likely typo (`softStop`, on for a sign-in address) waits for the person's own value.
- `DateField` has `seededCheck` off by default, so a stored date is no longer asked about either,
  and its button is full.
- `SmartFieldState` has a new `stored`: true while the field keeps this silence.
- With `seededCheck` on, the default of every other field, nothing changes.
- Do: in a form that edits a stored record, set `seededCheck={false}` on `EmailField`,
  `IbanField` and `PostcodeCity`.
- Check: an edit form with an address whose ending the field does not know.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "date-field",
        "email-field",
        "iban-field",
        "postcode-city",
        "smart-field"
      ],
      "look": "same",
      "why": "Which stored values are asked about changed, and with it when a button counts as full. How a question, a check or a button is drawn did not."
    }
  ]
}
```

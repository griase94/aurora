# Smart fields stand as close as plain ones outside a form too

- A smart field (`SmartField`, `MoneyField`, `AmountField`, `EmailField`, `IbanField`, `PostcodeCity`, `DateField
engine="smart"`) that stands outside a `Fieldset` and outside `form-rows` kept 28 px empty under itself for what it
  might say. In a stack with a gap of 16 px its next label stood 50 px below its frame, and 16 px below a plain field.
  Now both end with their frame, and a sentence or a chip opens a row of its own, as in a form.
  - Keep the room: `--au-field-line-room: 1.75rem` on the root of the app. A row of chips then stands 5 px nearer to its
    field; the entry below has the rule for the old distance.
- In a `Fieldset` and in `form-rows` nothing changes.
- The pill of a suggestion ("Did you mean … ?") is painted a pixel shorter above and below. It covered the lower edge of
  the focus ring of its field; nothing moves.
- An app that made up for the room with a smaller or negative margin takes that out.
- Check: forms and rows of fields without `form-rows`: the distance under amounts, dates, e-mail and IBAN fields, and a
  button that stands beside such a field.

```json aurora-entry
{
  "changes": [
    {
      "components": ["field-group", "postcode-city"],
      "look": "changed",
      "was": "Outside a form a smart field kept an empty row of 28 px under itself, a plain field did not.",
      "now": "Both end with their frame; what a field says opens a row.",
      "why": "One stack of fields showed two rhythms, and the wide one read as a hole in the form.",
      "keep": {
        "css": [
          ":root { --au-field-line-room: 1.75rem; }",
          "[data-chips][data-chips]:not(:is([data-slot=\"fieldset\"], .form-rows) *) { margin-block: 0; }"
        ]
      },
      "design": ["fields", "forms"]
    },
    {
      "components": ["smart-field"],
      "look": "changed",
      "was": "The pill of a suggestion covered the lower edge of the focus ring.",
      "now": "It is painted a pixel shorter above and below; its size and place are the same.",
      "keep": {
        "css": ".smart-chip, .smart-chip-x { background-clip: border-box; }"
      },
      "design": ["fields"]
    }
  ]
}
```

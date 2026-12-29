# Smart fields stand as close as plain ones outside a form too

- A smart field (`SmartField`, `MoneyField`, `AmountField`, `EmailField`, `IbanField`, `PostcodeCity`, `DateField
engine="smart"`) that stands outside a `Fieldset` and outside `form-rows` kept 28 px empty under itself for what it
  might say. In a stack with a gap of 16 px its next label stood 50 px below its frame, and 16 px below a plain field.
  Now both end with their frame, and a sentence or a chip opens a row of its own, as in a form.
  - Keep the room: `--au-field-line-room: 1.75rem` on `:root`; set further in it has no effect. A row of chips then stands 5 px nearer to its
    field; the entry below has the rule for the old distance.
- In a `Fieldset` and in `form-rows` nothing changes, but for one distance: under a date with an error its quick picks stand
  11 px closer to the sentence, as close as under the frame, and what follows moves up with them. They stood half way to the
  next label. While the date is being typed again they stay where they are, until the field has something to say.
- Under a finger a chip below a field answers its whole 44 px in a close form too: the next label lay over the lower edge.
- The pill of a suggestion ("Did you mean … ?") is painted a pixel shorter above and below. It covered the lower edge of
  the focus ring of its field; nothing moves.
- An app that made up for the room with a smaller or negative margin takes that out.
  - Find: `grep -rnE "\-m[tby]-|margin[a-z-]*:[^;]*-[0-9.]+(px|rem)" src`, and look for a smart field above.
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
      "components": ["field-group", "smart-field", "date-field"],
      "look": "changed",
      "was": "Under a date with an error the quick picks stood 14 px below the sentence and 13 px above the next label.",
      "now": "They stand 3 px below it.",
      "keep": {
        "none": "defect",
        "why": "Chips half way between two fields belong to neither."
      },
      "design": ["fields", "forms"]
    },
    {
      "components": ["smart-field"],
      "look": "changed",
      "was": "The pill of a suggestion covered the lower edge of the focus ring.",
      "now": "It is painted a pixel shorter above and below; its size and place are the same.",
      "keep": {
        "css": ".smart-chip.smart-chip.smart-chip, .smart-chip-x.smart-chip-x.smart-chip-x { background-clip: border-box; }"
      },
      "design": ["fields"]
    }
  ]
}
```

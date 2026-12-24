# An empty date is quieter, and a lone submit ends on the fields' line

- The mask of an empty `DateField size="hero"` ("TT.MM.JJJJ") is in the plain weight at the size it had. It was
  bold, and the loudest thing of an empty form. A date that is entered looks as before.
  - A hero date of your own (`HERO_INPUT`): add `HERO_MASK` (`@aurora/svelte/hero-field`).
- A `FormFooter` without `secondary` fills the form up to 40rem, so the submit ends on the fields' line, with the
  reason under it; it was as wide as its words from 28rem on. On a wider page nothing changes.
  - Keep the narrow button: `layout="inline"`. Find: `grep -rn "<FormFooter" src`.
- `RadioGroup layout="cards"`: a card of one line stands in the middle of its card, not at its top.
- The label of a `CheckboxRow`, a `Checkbox`, a `Switch` or a radio option no longer leaves one word alone on its last line.
- Check: an empty entry form, a form with one button at 768 and 1440 px, a group of cards without descriptions.

```json aurora-entry
{
  "changes": [
    {
      "components": ["date-field", "hero-field"],
      "look": "changed",
      "was": "The mask of an empty large date was bold.",
      "now": "It is in the plain weight, at the same size.",
      "why": "It names a format and is no value, and it was the loudest thing of an empty form.",
      "keep": {
        "css": "[data-variant=\"hero\"] .date-shell .smart-input::placeholder, [data-hero-shell] input::placeholder { font-weight: 600; }"
      },
      "design": ["fields"]
    },
    {
      "components": ["FormFooter"],
      "look": "changed",
      "was": "A submit alone in its footer was as wide as its words from 28rem on, with the reason beside it.",
      "now": "It fills the form up to 40rem, with the reason under it.",
      "why": "Every control of a stacked form ends on the same line.",
      "keep": {
        "prop": {
          "component": "FormFooter",
          "name": "layout",
          "value": "inline",
          "unless": ["secondary", "layout"]
        }
      },
      "design": ["forms"]
    },
    {
      "components": ["radio-group"],
      "look": "changed",
      "was": "In a card of one line the text stood nearer to the top.",
      "now": "It stands in the middle.",
      "keep": {
        "none": "defect",
        "why": "The text of a card without a description was off its centre."
      },
      "design": ["fields"]
    },
    {
      "components": ["checkbox", "radio-group", "switch"],
      "look": "changed",
      "was": "A long label could end with one word on a line of its own.",
      "now": "The last line holds at least two.",
      "keep": {
        "none": "defect",
        "why": "A single word on the last line reads as a mistake."
      },
      "design": ["fields"]
    }
  ]
}
```

# An empty date is quieter, and a lone submit ends on the fields' line

- The mask of an empty `DateField size="hero"` ("TT.MM.JJJJ") is in the plain weight at the size it had. It was
  bold, and the loudest thing of an empty form. A date that is entered looks as before.
  - Keep it bold: `--au-date-mask-weight: 600` on the app or on a part of it. New beside it: `--au-date-mask-scale`
    (`0.75` for a smaller mask).
  - A hero date of your own (`HERO_INPUT`): add `HERO_MASK` (`@aurora/svelte/hero-field`).
- A `FormFooter` without `secondary` fills the form up to 40rem, so the submit ends on the fields' line, with the
  reason under it; it was as wide as its words from 28rem on. On a wider page nothing changes.
  - Keep the narrow button: `layout="inline"`, also in place of a `layout="stack"` that did nothing there.
    Find: `grep -rn "<FormFooter" src`.
- `RadioGroup layout="cards"`: the text of a card without a description stands in the middle of its card, not nearer
  to the top. A group that has such a card takes the inset that needs for every card (17 px instead of 12 at `md`), so
  first lines side by side stay on one height. A group in which every card has a description looks as before.
- `RadioGroup size="xl"`: the first line stands level with the middle of its circle; it stood 4 px higher.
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
        "css": ":root { --au-date-mask-weight: 600; }"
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
      "was": "In a card without a description the text stood nearer to the top, and at size xl a label stood above the middle of its circle.",
      "now": "The text stands in the middle of its card, every card of such a group takes the inset that needs, and a label stands level with its circle.",
      "keep": {
        "none": "defect",
        "why": "The text was off the centre of its card and of its circle."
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

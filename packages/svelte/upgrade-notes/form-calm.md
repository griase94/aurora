# An empty date is quieter, and cards of one line stand in their middle

- The mask of an empty `DateField size="hero"` ("TT.MM.JJJJ") is in the plain weight at the size it had. It was
  bold, and the loudest thing of an empty form. A date that is entered looks as before.
  - Keep it bold: `--au-date-mask-weight: 600` on the app or on a part of it. New beside it: `--au-date-mask-scale`
    (`0.75` for a smaller mask).
  - A hero date of your own (`HERO_INPUT`): add `HERO_MASK` (`@aurora/svelte/hero-field`).
- `RadioGroup layout="cards"`: the text of a card without a description stands in the middle of its card, not nearer
  to the top. A group that has such a card takes the inset that needs for every card (17 px instead of 12 at `md`), so
  first lines side by side stay on one height. A group in which every card has a description looks as before.
- `RadioGroup size="xl"`: the first line stands level with the middle of its circle; it stood 4 px higher.
- The label of a `CheckboxRow`, a `Checkbox`, a `Switch` or a radio option no longer leaves one word alone on its last line.
- The chosen day of a calendar keeps its fill while the mouse is on it. Its figure turned white on nearly white there, so
  it was gone right after the click that chose it.
- `Field.Root` beside a `FieldGroup` in one row: their labels and frames stand on one line. The label row of a
  `Field.Root` was 1 px less tall, so its frame stood 1 px higher; a form of `Field.Root`s grows by 1 px a field.
- Check: an empty entry form, a group of cards without descriptions.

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
      "components": ["date-field"],
      "look": "changed",
      "was": "Under the mouse the chosen day of the calendar lost its fill, and its white figure with it.",
      "now": "It keeps its fill.",
      "keep": {
        "none": "defect",
        "why": "The day that was just chosen could not be read."
      },
      "design": ["fields"]
    },
    {
      "components": ["field"],
      "look": "changed",
      "was": "The label row of a Field.Root was 1 px less tall than a FieldGroup's, so side by side their frames stood 1 px apart.",
      "now": "Both rows are 20 px tall, and the frames stand on one line.",
      "keep": {
        "none": "defect",
        "why": "Two fields of one row did not line up."
      },
      "design": ["fields", "forms"]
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

# PeriodPicker keeps to its room: a list that opens above, whole words, 30rem at most

- The list opens above the control where too little room is left under it. Before, it shrank into that
  room, down to its title.
- `layout="fill"` takes the row up to 30rem. Before, its steps stood at the two ends of any row.
  In a `FieldGroup` or a `Field` it still ends where the other fields end.
- In a card narrower than about 220px the name takes a line of its own over the two steps. Before,
  "February" could break inside the word.
- Find: `grep -rnE "<PeriodPicker" src`.
- Do: nothing. Where `layout="fill"` has to fill a wider row, give it `class="max-w-none"`.
  Where `contentProps` sets a height for the list, add `min-h-0` to its class.
- Check: a picker with `layout="fill"` in a wide page and in a narrow card.

```json aurora-entry
{
  "changes": [
    {
      "components": ["period-picker"],
      "look": "changed",
      "was": "With layout fill the two steps stood at the ends of any row, and a long name broke inside the word in a narrow card.",
      "now": "It fills the row up to 30rem, and in a narrow card the name stands on a line of its own over the steps.",
      "keep": {
        "none": "defect",
        "why": "Steps a whole page apart and a name in pieces are faults; max-w-none on the control brings the full row back."
      },
      "story": "components-choice-periodpicker--widths"
    }
  ]
}
```

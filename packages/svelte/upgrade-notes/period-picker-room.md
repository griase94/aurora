# PeriodPicker keeps to its room: a list that opens above, whole words, 30rem at most

- The list opens above the control where too little room is left under it. Before, it shrank into that
  room, down to its title. The list of years ends in the middle of a row, so it shows that it goes on.
- `layout="fill"` takes the row up to 30rem. Before, its steps stood at the two ends of any row.
  In a `FieldGroup` or a `Field` it still ends where the other fields end.
- With `layout="fill"` in a card narrower than about 230px the name takes a line of its own over the two
  steps. Before, "February" could break inside the word. With `look="split"` the name is also set a little
  smaller where the control is narrower than 16rem.
- Find: `grep -rnE "PeriodPicker|period-picker" src tests`: the tag, a wrapper of your own, styles and tests.
  A tag over several lines shows its `layout` and `contentProps` with `-A8`.
- Decide: may `layout="fill"` end at 30rem? The recipe below keeps the full row everywhere;
  `class="max-w-none"` does it for one control.
- Do: where `contentProps` sets a height for the list, or `avoidCollisions: false`, add `min-h-0` to its
  class. The list has a least height now, and without that class it can reach past the window.
- Tests: names, roles and `data-*` attributes are the same. One that measures the width of a `fill`, or
  expects the list under the control, can find something else.
- Check: a picker with `layout="fill"` in a wide page and in a narrow card, and one near the window's end.

```json aurora-entry
{
  "changes": [
    {
      "components": ["period-picker"],
      "look": "changed",
      "was": "With layout fill the control took any row whole, with its two steps at the ends.",
      "now": "It fills the row up to 30rem; in a Field or a FieldGroup it still ends with the other fields.",
      "keep": {
        "css": "[data-slot=\"period-picker\"][data-layout=\"fill\"][data-slot][data-layout] { max-inline-size: 100%; }"
      },
      "story": "components-choice-periodpicker--widths"
    },
    {
      "components": ["period-picker"],
      "look": "changed",
      "was": "Near the window's end the list shrank into the room under the control, down to its title, and with layout fill a long name broke inside the word in a narrow card.",
      "now": "The list opens above where there is more room, the list of years ends in half a row, and in a narrow card the name stands whole on a line of its own over the steps, a little smaller in the split look.",
      "keep": {
        "none": "defect",
        "why": "A list without a choice in sight and a name in pieces are faults."
      },
      "story": "components-choice-periodpicker--widths"
    }
  ]
}
```

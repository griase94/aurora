# PeriodPicker: on a phone the list of years opens at the chosen year

- With `unit="year"` the sheet opens with the chosen year in the middle, as the list beside the control
  does. Before, it opened at the first year.
- Find: `grep -rnE "PeriodPicker|period-picker" src tests`: the tag, a wrapper of your own, and tests.
- Do: nothing. Names, roles and focus are the same; a phone test that expects the first year on the
  screen finds the chosen one.
- Check: a picker with `unit="year"` at 390px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["period-picker"],
      "look": "changed",
      "was": "On a phone the list of years opened at its first year, whichever was chosen.",
      "now": "It opens with the chosen year in the middle.",
      "keep": {
        "none": "defect",
        "why": "The chosen year held the focus, out of sight."
      },
      "story": "components-choice-periodpicker--units"
    }
  ]
}
```

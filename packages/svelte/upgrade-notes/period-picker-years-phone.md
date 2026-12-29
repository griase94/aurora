# PeriodPicker: on an upright phone the list of years opens at the chosen year

- With `unit="year"` on a phone held upright the sheet opens with the chosen year in sight, in the middle
  where the list allows, as the list beside the control does. Before, it opened at the first year. On a
  phone lying on its side it still does.
- Find: `grep -rnE "PeriodPicker|period-picker" src tests`: the tag, a wrapper of your own, and tests.
- Do: nothing. Names, roles and focus are the same; a phone test that expects the first year on the
  screen finds the chosen one.
- Check: at 390 by 844px under a finger, a picker with `unit="year"` and a year well down the list, eight
  years back for one. The current year stands near the top and shows no difference.

```json aurora-entry
{
  "changes": [
    {
      "components": ["period-picker"],
      "look": "changed",
      "was": "On an upright phone the list of years opened at its first year, whichever was chosen.",
      "now": "On an upright phone it opens with the chosen year in sight, in the middle where the list allows.",
      "keep": {
        "none": "defect",
        "why": "The chosen year held the focus, out of sight."
      },
      "story": "components-choice-periodpicker--units"
    }
  ]
}
```

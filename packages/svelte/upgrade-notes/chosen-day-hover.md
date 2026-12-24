# The chosen day of a calendar stays readable under the mouse

- The chosen day of `DateField`'s calendar keeps its fill while the mouse is on it. It took the light ground of the
  hover there and kept its light figure, so right after the click that chose it the day could not be read.
- Find: `grep -rn "date-calendar-day-" src`, for a style or a test of the app that worked around it.
- Do: nothing. A workaround can go.
- Check: choose a day with the mouse and leave the pointer on it.

```json aurora-entry
{
  "changes": [
    {
      "components": ["date-field"],
      "look": "changed",
      "was": "Under the mouse the chosen day of the calendar lost its fill, and its light figure stood on the hover's light ground.",
      "now": "It keeps its fill.",
      "keep": {
        "none": "defect",
        "why": "The day that was just chosen could not be read."
      },
      "design": ["fields"]
    }
  ]
}
```

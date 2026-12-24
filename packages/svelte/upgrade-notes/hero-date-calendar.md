# A large date can have its calendar where the plain fields have it

- New on `DateField size="hero"`: `calendarAt`. With `end` the calendar's button stands at the trailing edge, as in every
  other date field, and the check or the alert stands between the date and the button. For a form that stacks a large
  date above plain ones: a finger finds the calendar on one side. The date stays right-aligned.
- `start` is the default and nothing changes without the prop: the calendar leads, in line with the sign of an amount
  beside it.
- `heroAnatomy="figure"` on the smart engine only, which are both defaults.
- In a page that reads from right to left, the lock of a read-only field stands on the line of the other marks, and
  the figure of a large one keeps 8 px from it. Before, they touched.

```json aurora-entry
{
  "changes": [
    {
      "components": ["date-field"],
      "look": "same",
      "why": "A new value beside the default: no date field looks different until an app sets it."
    },
    {
      "components": ["smart-field"],
      "look": "changed",
      "was": "Read from right to left, the lock of a read-only field stood 8px off the line of the other marks, and a large figure touched it.",
      "now": "The lock stands on that line and a large figure keeps 8px from it. Read from left to right nothing changes.",
      "keep": {
        "none": "defect",
        "why": "The gap was set for one writing direction only."
      },
      "design": ["forms"]
    }
  ]
}
```

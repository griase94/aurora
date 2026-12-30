# A large date can have its calendar where the plain fields have it

- New on `DateField size="hero"`: `calendarAt`. With `end` the calendar's button stands at the trailing edge, as in every
  other date field, and the check or the alert stands between the date and the button. For a form that stacks a large
  date above plain ones: a finger finds the calendar on one side. The date stays right-aligned.
- `start` is the default and nothing changes without the prop: the calendar leads, in line with the sign of an amount
  beside it.
- `heroAnatomy="figure"` on the smart engine only, which are both defaults.
- In a page that reads from right to left, the check, the alert and the lock of a smart field (amount, date, email,
  IBAN) keep their 8 px from the value, not from the edge, and the figure of a large read-only field keeps them too.
  Before, the value and the mark touched.
- The alert of a large amount and of a large date ends 12 px inside the frame, as in every other field: it stood 2 px
  further out on a phone and 4 px further in on a wide screen, so the marks of one form stood on three lines. In a
  field of 12rem or less it ends 10 px inside, for the digits.
- A disabled large date has the ink of a disabled large amount. It kept the full ink of one that can be changed.

```json aurora-entry
{
  "changes": [
    {
      "components": ["date-field"],
      "look": "same",
      "why": "A new value beside the default: no date field looks different until an app sets it."
    },
    {
      "components": ["money-field", "smart-field"],
      "look": "changed",
      "was": "Read from right to left, a check, an alert or a lock stood 8px off the edge and touched the value.",
      "now": "It stands at the edge and keeps 8px from the value. Read from left to right nothing changes.",
      "keep": {
        "none": "defect",
        "why": "The gap was set for one writing direction only."
      },
      "design": ["forms"]
    },
    {
      "components": ["money-field", "date-field"],
      "look": "changed",
      "was": "The alert of a large amount or date ended 10 px inside the frame on a phone and 16 px on a wide screen.",
      "now": "It ends 12 px inside, on one line with the alerts of the other fields; 10 px in a field of 12rem or less.",
      "keep": {
        "none": "defect",
        "why": "The marks of one form stood on three lines."
      },
      "design": ["forms"]
    },
    {
      "components": ["date-field"],
      "look": "changed",
      "was": "A disabled large date kept the full ink of an editable one.",
      "now": "It has the quiet ink of every disabled field, as the large amount beside it.",
      "keep": {
        "none": "defect",
        "why": "In Dark a field that is off was the brightest thing of the form."
      },
      "design": ["forms"]
    }
  ]
}
```

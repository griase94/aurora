# The quick picks stay beside a date that is there already

- From 768 px on, a `DateField` with `quick` showed no picks at all where it started with a date, or once one was
  picked: they stood in the frame only while it was empty. They stay in the frame now, beside a stored, a picked or a
  typed date, with that day marked, and give way while the person types. In a frame without room for them they stand in
  the row under it, as beside an empty field. The room of a check or an alert counts from the start, so a pick moves
  nothing: a frame that held its picks with less than 2rem to spare has them under it now, empty too.
- With its picks in the frame, a day nobody typed (a pick, one from the calendar, a stored date) opens no row with the
  day in words any more: every pick moved the form. A screen reader hears the day as before, and a typed day is spelled
  out as before.
- Find: `grep -rnE "quick(=|\b)" src --include="*.svelte" | grep DateField`. Do: nothing. A test that expected no
  picks beside a filled date finds them; one that waits for the day in words after a pick reads the field's value instead.

```json aurora-entry
{
  "changes": [
    {
      "components": ["date-field"],
      "look": "changed",
      "was": "From 768px on, a date field that held a stored or picked date showed no quick picks.",
      "now": "They stand in the frame beside the date, the field's day marked, or under it where the frame has no room. A picked day opens no row with its words.",
      "keep": {
        "none": "defect",
        "why": "The picks were meant to be one press away at every width."
      },
      "design": ["fields", "forms"]
    }
  ]
}
```

# The quick picks stay beside a date that is there already

- From 768 px on, a `DateField` with `quick` showed no picks at all where it started with a date, or once one was
  picked: they stood in the frame only while it was empty. They stay in the frame now, beside a stored, a picked or a
  typed date, with that day marked, and give way while the person types. In a frame without room for them they stand in
  the row under it, as beside an empty field. The room of a check or an alert counts from the start, so a pick moves
  nothing: a frame between 19 and 20.75rem wide (a large one between 26 and 28rem) has its picks under it now, empty too.
- Find: `grep -rnE "quick(=|\b)" src --include="*.svelte" | grep DateField`. Do: nothing. A test that expected no
  picks beside a filled date finds them.

```json aurora-entry
{
  "changes": [
    {
      "components": ["date-field"],
      "look": "changed",
      "was": "From 768px on, a date field that held a stored or picked date showed no quick picks.",
      "now": "They stand in the frame beside the date, the field's day marked, or under it where the frame has no room.",
      "keep": {
        "none": "defect",
        "why": "The picks were meant to be one press away at every width."
      },
      "design": ["fields", "forms"]
    }
  ]
}
```

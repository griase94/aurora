# PeriodPicker chooses the month, quarter or year a page is about

- `PeriodPicker` steps through periods, by value or by link; its arithmetic is in `@aurora/svelte/date`.

```json aurora-entry
{
  "silent": true,
  "changes": [
    {
      "components": ["_shared", "date-field"],
      "look": "same",
      "why": "The classes of the calendar's quick choice became one shared constant with the same value."
    },
    {
      "components": ["engines", "studio-looks"],
      "look": "same",
      "why": "The date entry gained the period functions and the unstable entry the looks of the new PeriodPicker; nothing that was there changed."
    }
  ]
}
```

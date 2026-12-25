# TimeField reads a time the way it is typed

- `TimeField` takes a time of day as it is typed, `930`, `9:30` or `9pm`, and holds `HH:mm`.
- `SmartField` takes `inputProps` for more attributes on its input, and `confirmationTone: "idle"` for a
  fact about the value instead of an all-clear.

```json aurora-entry
{
  "changes": [
    {
      "components": ["smart-field"],
      "look": "same",
      "why": "Two additions for fields built on it; a field that uses neither renders as before."
    }
  ]
}
```

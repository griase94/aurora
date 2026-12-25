# TimeField reads a time the way it is typed

- `TimeField` takes a time of day as it is typed, `930`, `9:30` or `9pm`, and holds `HH:mm`.
- `SmartField` binds its input as `ref` too, takes `inputProps` for more attributes on it, and
  `confirmationTone: "idle"` for a fact about the value instead of an all-clear.

```json aurora-entry
{
  "changes": [
    {
      "components": ["smart-field"],
      "look": "same",
      "why": "Additions for fields built on it; a field that uses neither renders as before."
    }
  ]
}
```

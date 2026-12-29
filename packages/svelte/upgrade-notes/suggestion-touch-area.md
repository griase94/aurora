# A suggestion under a field leaves the field its lower edge

- Under a finger a suggestion under a field ("Did you mean", the days a date asks about, "Show working") answers 44 px. Up to 9 px of
  that lay on the field above, so a press on its lower edge took the suggestion. The 44 px start under the frame now.
  What one sees is unchanged.
- An own `hit-area` close under a control can do the same: `--hit-shift: 0.5rem` on it moves its area down by 8 px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["field-group", "date-field"],
      "look": "same",
      "why": "Only the invisible area that answers a finger moved."
    }
  ]
}
```

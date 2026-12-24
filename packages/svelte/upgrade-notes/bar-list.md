# BarList compares a few amounts on one ruler

- `BarList` puts a few amounts of one kind beside each other, above and below zero.

```json aurora-entry
{
  "silent": true,
  "changes": [
    {
      "components": ["studio-looks"],
      "look": "same",
      "why": "The unstable entry also exports the ruler of the new BarList; nothing that was there changed."
    },
    {
      "components": ["_shared", "meter"],
      "look": "same",
      "why": "The rule that divides long words moved from Meter's own file to the shared ones, word for word."
    }
  ]
}
```

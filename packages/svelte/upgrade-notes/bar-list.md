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
      "components": ["meter"],
      "look": "same",
      "why": "Long words divide by the library's shared rule instead of a copy of it; Safari keeps six letters on each side instead of five."
    }
  ]
}
```

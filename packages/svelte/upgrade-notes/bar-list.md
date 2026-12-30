# BarList compares a few amounts on one ruler

- `BarList` puts a few amounts of one kind beside each other, above and below zero.
- In Safari, `Meter` and `StackedMeter` leave a label's word of ten or eleven letters whole. Before,
  Safari could divide it after five.

```json aurora-entry
{
  "changes": [
    {
      "components": ["studio-looks"],
      "look": "same",
      "why": "The unstable entry also exports the ruler of the new BarList; nothing that was there changed."
    },
    {
      "components": ["meter"],
      "look": "changed",
      "was": "Safari could divide a word of ten letters in a label, five on each side.",
      "now": "Safari leaves six letters on each side of a hyphen, so a word that short stays whole.",
      "keep": {
        "none": "defect",
        "why": "Every other part divides long words this way, and Chromium never divided so short a word."
      },
      "story": "components-data-display-meter--long-content"
    }
  ]
}
```

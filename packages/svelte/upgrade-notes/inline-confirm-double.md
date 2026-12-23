# InlineConfirm takes one step per double click

- A double click, a double tap or a held Enter arms the button or confirms, never both. In a
  right-to-left page the time bar empties towards the right edge.
- Find: `grep -rn "<InlineConfirm" src`, and in tests `grep -rniE "dblclick" tests`.
- Do: nothing in the app. A test that confirms with a double click, or with two touch taps less
  than half a second apart, waits between the two steps.
- Check: arm and confirm one action with a mouse and with a finger.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "inline-confirm"
      ],
      "look": "changed",
      "was": "In a right-to-left page the time bar of the armed button emptied towards the left edge.",
      "now": "It empties towards the right edge, where a right-to-left line starts.",
      "keep": {
        "none": "defect",
        "why": "The bar ran against the reading direction. In a left-to-right page nothing looks different."
      },
      "design": [
        "buttons",
        "motion"
      ]
    }
  ]
}
```

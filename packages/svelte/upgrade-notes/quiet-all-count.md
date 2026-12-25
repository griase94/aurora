# The count of a quiet "All" chip is ink

- An option of FilterChips with `selectedLook: "quiet"` is chosen and narrows nothing, so it wears ink. Its count now does too.
  It took the colours of the brand's fill before: a brand digit, and a zero in white on almost white, which nobody could read in Light.
- Nothing to do. Find: `grep -rn "selectedLook" src`. The "All" of a list query shows no count and is not touched.
- Check: a list with that chip and a count, and the same list when it is empty, in Light and Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["pill-class", "FilterChips"],
      "look": "changed",
      "was": "The count on a chosen chip with `selectedLook: \"quiet\"` was in the brand's colour, and in Light a zero was white on almost white.",
      "now": "The count is in the ink of the chip's label, and a zero is outlined as on the chips beside it.",
      "keep": {
        "none": "defect",
        "why": "In Light the zero could not be read."
      },
      "story": "components-choice-filterchips--quiet-all",
      "design": ["lists", "colour"]
    }
  ]
}
```

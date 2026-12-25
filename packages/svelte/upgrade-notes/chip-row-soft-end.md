# A scrolling chip row ends softly at every place

- In a scrolling row of filter chips, what shows of the next chip runs out softly from its leading edge
  to the row's edge. Before, 4 to 8px of it stood there with a hard edge, and a little more was almost gone.
- Where the next chip does not show, the rounded end of the last whole chip runs out behind its count
  or its last letter. Before, it was cut off flat.
- A next chip narrower than its touch target (one character) counts from where it is seen, so the row
  never looks complete while a chip hides behind its edge.
- A row without counts scrolls without a jump in its fade.
- Find: `grep -rnE "<FilterChips" src`.
- Do: nothing.
- Check: a phone width, a scrolling row whose next chip shows only a few pixels.

```json aurora-entry
{
  "changes": [
    {
      "components": ["segmented-control", "FilterChips"],
      "look": "changed",
      "was": "Between 4 and 8px of the next filter chip stood at the row's end with a hard edge; with less of it, the last whole chip was cut off flat behind its count.",
      "now": "What shows of the next chip, or the end of the last whole chip behind its words, runs out softly to nothing.",
      "keep": {
        "none": "defect",
        "why": "The row ended in a hard cut, or looked complete while a short chip hid behind its edge."
      },
      "story": "components-choice-filterchips--overflow",
      "design": ["lists"]
    }
  ]
}
```

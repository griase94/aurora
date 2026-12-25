# A filter chip that fits whole keeps its count

- In a scrolling row of filter chips, the last chip that fits whole keeps its words and its count: the
  fade at the end begins behind them. Before, a chip that ended just before the row's edge lost its
  count and the end of its words.
- Where the next chip does not show, or less than 4px of it, the end of the whole chip's capsule is
  cut off behind the count, so the row still says that it goes on.
- Find: `grep -rnE "<FilterChips" src`.
- Do: nothing. A chip that the edge really cuts fades as before.
- Check: a phone width, a scrolling row whose chip ends close to the edge.

```json aurora-entry
{
  "changes": [
    {
      "components": ["segmented-control", "FilterChips"],
      "look": "changed",
      "was": "A filter chip that ended less than 40px before the edge of a scrolling row was faded, its count with it.",
      "now": "Its words and its count stay. The fade begins behind the chip; where less than 4px of the next one shows, it takes the end of the capsule behind the count.",
      "keep": {
        "none": "defect",
        "why": "A chip that lies whole inside the row lost its count."
      },
      "story": "components-choice-filterchips--overflow",
      "design": ["lists"]
    }
  ]
}
```

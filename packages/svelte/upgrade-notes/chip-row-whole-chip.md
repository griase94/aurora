# A filter chip that fits whole keeps its count

- In a scrolling row of filter chips, the fade at the end begins behind the last chip that fits
  whole. Before, a chip that ended just before the row's edge lost its count and the end of its words.
- Find: `grep -rnE "<FilterChips" src`.
- Do: nothing. A chip that the edge really cuts fades as before.
- Check: a phone width, a scrolling row whose chip ends close to the edge.

```json aurora-entry
{
  "changes": [
    {
      "components": ["segmented-control"],
      "look": "changed",
      "was": "A filter chip that ended less than 40px before the edge of a scrolling row was faded, its count with it.",
      "now": "It stays whole; the fade covers only the next chip, or a sliver of that one's capsule shows.",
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

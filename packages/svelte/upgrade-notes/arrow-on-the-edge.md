# The arrow of a link and the signs of a checklist stand on their lines

- The arrow after a DrillLink, and after a QuietAction, which is built on it, ended 5 px before the end of the
  link, so a link at the end of a heading line stopped short of the edge of the card under it. The arrow ends on
  that edge now, and the link is 4 px narrower: what follows it in a row stands 4 px nearer.
- In a Checklist the signs stood 3 px under the middle of the label's first line, and rows were 2 px in from the
  text above and below them on both sides. The signs stand on the middle now, the rows start and end with the text
  around them, and the arrow of a fix link ends there too: its box is 10 px wide, without the air after the arrow.
- Find: `grep -rnE -A6 "<(DrillLink|QuietAction|Checklist)" src` for a margin, a padding or a gap that made up for it;
  `grep -rnE "drill-link-chevron|ck-ic|ck-item|ck-fix" src tests` for styles and tests that reach into the parts.
- Do: take such a correction out. Without one there is nothing to do.
- Check: a heading line that ends with a link over a card, and a checklist in a card. A screenshot of either is
  written again.

```json aurora-entry
{
  "changes": [
    {
      "components": ["drill-link", "quiet-action"],
      "look": "changed",
      "was": "The arrow ended 5 px before the end of the link, beside the edge of the card under it.",
      "now": "The arrow ends on that edge.",
      "keep": {
        "none": "defect",
        "why": "The gap was the empty part of the arrow's own box: the link's end missed every edge it was set on by 5 px."
      },
      "design": ["lists"]
    },
    {
      "components": ["checklist"],
      "look": "changed",
      "was": "The signs stood 3 px under the middle of their line, and the rows 2 px in from the text around them.",
      "now": "The signs stand on the middle of the first line, the rows on the edges of the text around them.",
      "keep": {
        "none": "defect",
        "why": "A sign beside a line belongs on its middle, and it stood 3 px too low at every width. The rows' own 2 px answered to no edge: they put every sign and every fix link beside the line their card sets."
      },
      "design": ["lists"]
    }
  ]
}
```

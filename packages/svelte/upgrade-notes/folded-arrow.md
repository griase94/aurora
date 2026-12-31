# A folded link's arrow stands in the middle of its target again

- Since a link's arrow ends on its edge, the arrow of a DrillLink with `fold` stood 5 px off the middle of its
  24 px target where only the arrow is left. It stands in the middle again, and so does the arrow of a folded
  link back, which was 2 px off. At the end of a row the lone arrow therefore ends 5 px further in than an
  arrow behind its label. A link that shows its words is unchanged.
- Find: `grep -rnE -A6 "<(DrillLink|QuietAction)" src | grep fold`.
- Do: nothing.
- Check: a folded link in a container under 520 px. A screenshot of it is written again.

```json aurora-entry
{
  "changes": [
    {
      "components": ["drill-link", "quiet-action"],
      "look": "changed",
      "was": "Folded to its arrow, a link had it 5 px off the middle of its 24 px target, a link back 2 px.",
      "now": "The arrow stands in the middle of the target.",
      "keep": {
        "none": "defect",
        "why": "An arrow alone in a target belongs in its middle: off it, the arrow stood well to one side of the focus ring."
      },
      "design": ["lists"]
    }
  ]
}
```

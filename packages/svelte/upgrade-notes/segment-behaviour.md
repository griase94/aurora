# A SegmentedControl keeps its arrow keys beside a handler of yours

- An `onkeydown` on SegmentedControl replaced the control's own, so the arrow keys, Home and End were
  dead. It now runs first, and the control answers the key after it unless the handler calls
  `preventDefault()`. Find: `grep -rnE "<SegmentedControl" -A12 src | grep onkeydown`. Do: take
  out a copy of the arrow handling an app wrote for itself, or the selection moves twice.
- In a stretched switch a word longer than its segment is divided. It ran into the next segment.
- An option's `disabled` also takes a string, the reason. Such a segment stays within reach of the
  keyboard, is read with its reason and shows it as its tooltip. Decide: where an app explains a
  closed option beside the switch today, the reason can move into the option too.
- Check: a stretched switch with long labels on a phone.

```json aurora-entry
{
  "changes": [
    {
      "components": ["segmented-control", "tabs"],
      "look": "changed",
      "was": "In a stretched switch a word longer than its segment ran into the next one.",
      "now": "The word is divided and stays in its segment.",
      "keep": {
        "none": "defect",
        "why": "The word ran into its neighbour and could not be read."
      },
      "design": ["type"]
    }
  ]
}
```

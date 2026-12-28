# The chosen segment has a firmer edge

- `SegmentedControl`, `GateLine` and segmented Tabs: the chosen segment has a second hairline over the
  faint one of its lift, in Light and in Dark, so its edge is about twice as strong. The view switch in
  a `ListHead` is one of them. Ink, weight and size are as they were.
- New: `chip` on `SegmentedControl` and `Tabs`, `edged` (the default) or `plain`, and `segmentChip` on
  `AuroraRoot` for the whole app.
- Keep the faint edge: `segmentChip="plain"` on `AuroraRoot`, or `chip="plain"` on one control. A
  `GateLine` has no `chip`: `class="[--segment-chip-edge:transparent]"` on it does the same.
- In CSS: `:root { --segment-chip-edge: transparent; }`. While that line stands, `chip="edged"` draws
  nothing more either: take it out when the firm edge is wanted.
- An app that sets `--segment-chip-edge` itself keeps the edge it set. Take the line out where it says
  `var(--hairline)`: that is the default now. Where only one part of the page sets it, the other
  switches get the firm edge.
- Find: `grep -rnE '<SegmentedControl|<GateLine|segmented|segment-chip-edge' src`.
- Check: a switch above a list and one in a card, in both modes.

```json aurora-entry
{
  "changes": [
    {
      "components": ["segmented-control", "tabs", "gate-line"],
      "look": "changed",
      "was": "The chosen segment of a switch, and of segmented Tabs, had only the faint hairline of its lift.",
      "now": "A second hairline lies over it: the edge is about twice as strong.",
      "keep": {
        "css": [":root { --segment-chip-edge: transparent; }"],
        "hooks": ["--segment-chip-edge"]
      },
      "design": ["layout", "forms"],
      "story": "components-choice-segmentedcontrol--the-chosen-segment"
    },
    {
      "components": ["_shared", "aurora-root"],
      "look": "same",
      "why": "They hand the new setting on and draw nothing."
    }
  ]
}
```

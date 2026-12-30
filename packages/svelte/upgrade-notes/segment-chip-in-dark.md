# In Dark the chosen segment stands out from its track

- The chosen segment of SegmentedControl and of `Tabs variant="segmented"` was one step lighter than its
  track in Dark, and on a phone it was the label alone that told it from the others. Its ground is the
  overlay surface now, two steps above the track. Light does not change.
- In a Light part of a Dark page (`data-aurora-brand` or `data-theme` with its own mode) a flash was drawn with the
  Dark blend and could not be seen. It is drawn with the Light one now.
- Find: `grep -rnE "\-\-(segment-chip|flash-blend)([^-a-z]|$)" src`. Do: nothing where a value of your own stands on the control or
  on a part of the page inside the scope: it wins. For a whole app set it on the element that carries
  `data-aurora-mode`, `data-aurora-brand` or `data-theme`; further out the library's value comes in between.
- Check: a segmented switch in Dark on a page, on a card and in a dialog.

```json aurora-entry
{
  "changes": [
    {
      "components": ["segmented-control", "tabs", "gate-line", "styles"],
      "look": "changed",
      "was": "In Dark the chosen segment had the card's colour, one step above its track.",
      "now": "It has the overlay surface, two steps above.",
      "keep": {
        "css": [
          ":is(.dark, [data-aurora-mode=\"dark\"]) { --segment-chip: var(--card); }",
          "@media (prefers-color-scheme: dark) { [data-aurora-mode=\"system\"] { --segment-chip: var(--card); } }"
        ]
      },
      "story": "components-choice-segmentedcontrol--states",
      "design": ["forms", "navigation"]
    },
    {
      "components": ["motion"],
      "look": "changed",
      "was": "In a Light part of a Dark page a flash was drawn with the Dark blend and could not be seen.",
      "now": "It is drawn with the Light one.",
      "keep": {
        "none": "defect",
        "why": "The flash was invisible there."
      },
      "design": ["motion"]
    }
  ]
}
```

# In Dark the chosen segment stands out from its track

- The chosen segment of SegmentedControl and of `Tabs variant="segmented"` was one step lighter than its
  track in Dark, and on a phone it was the label alone that told it from the others. Its ground is the
  overlay surface now, two steps above the track. Light does not change.
- In a Light part of a Dark page (`data-aurora-brand` or `data-theme` with its own mode) a flash was drawn with the
  Dark blend and could not be seen. It is drawn with the Light one now.
- An app that sets `--segment-chip` keeps its colour, wherever it set it. An app that gives a part of the page a `--card` of its
  own keeps it on the chosen segment in Light, not in Dark. Do: `--segment-chip-ground: initial` beside that `--card`. Find:
  `grep -rnE "\-\-card[\"']?[[:space:]]*([:=,]|$)" src`.
- An app that sets `--flash-blend` in `@layer base`, in `@theme` or further out than the element that names the brand or the theme:
  put it outside the layers, on that element. Find: `grep -rn "flash-blend" src`.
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
        "css": ":root, [data-aurora-brand], [data-theme], .dark, [data-aurora-mode] { --segment-chip-ground: initial; }"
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

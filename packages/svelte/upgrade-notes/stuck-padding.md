# A pinned head is marked when it pins, in a padded scroller too

- `use:stuck` without an `offset`, the column head of `EntityList` and the title bar of `ListHead` on a phone set `data-stuck` when the head pins. In a scroll container with top padding they set it only after that padding had scrolled by, so the head stood without its fade for that stretch. With `edge: "bottom"` the padding at the bottom counts the same way.
- An `offset` of your own keeps its meaning: px from the container's edge. `offset: 0` on a head that cancels the padding with a negative `top` still works and is no longer needed.

```json aurora-entry
{
  "changes": [
    {
      "components": ["entity-row", "list-toolbar", "actions"],
      "look": "changed",
      "was": "In a scroll container with padding, a pinned head got its fade late, by the padding.",
      "now": "It gets it when it pins.",
      "keep": {
        "none": "defect",
        "why": "Rows were cut hard at the head's edge until the mark came."
      },
      "story": "foundations-pinned-regions--stack",
      "design": ["lists"]
    }
  ]
}
```

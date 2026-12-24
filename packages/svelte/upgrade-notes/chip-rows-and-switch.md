# Chip rows show that they go on, and an off switch shows its thumb

- A scrolling row of filter chips lets the next chip's words run out at the edge. Before, a chip
  that did not fit was blanked, and on a phone the row looked complete.
- Wrapped chips stand 10px apart under each other instead of 18px.
- The thumb of a switch that is off is ink grey in Light, as it was in Dark.
- `bleed` on a single row works together with `allowFive`, as its name says: a row that wraps keeps
  to its column.
- "Reset all" on a line of its own starts on the chips' edge, 8px further out.
- Find: `grep -rnE "<(FilterChips|TogglePill|Switch)" src`.
- Do: where an app sets its own row of `TogglePill`, write `gap-x-2` in place of `gap-2`, so it
  wraps like the chips.
- Check: a phone width, for the filters above a list and for rows with a switch.

```json aurora-entry
{
  "changes": [
    {
      "components": ["chip-row-class", "FilterChips"],
      "look": "changed",
      "was": "Wrapped lines of filter chips stood 18px apart, and 8px beside each other.",
      "now": "They stand 10px apart, 14px on a touch tablet; the hit areas of two lines touch.",
      "keep": { "css": ":root { --au-filter-chips-row-gap: 0.5rem; }" },
      "story": "components-choice-filterchips--wrapped-lines",
      "design": ["lists", "layout"]
    },
    {
      "components": ["FilterChips", "segmented-control"],
      "look": "changed",
      "was": "In a scrolling row a chip cut by the edge was blanked down to 8px of its capsule.",
      "now": "Its first words fade out at the edge, so the row says that it goes on.",
      "keep": {
        "none": "defect",
        "why": "On a phone the row looked complete and its other filters were not found."
      },
      "story": "components-choice-filterchips--overflow",
      "design": ["lists"]
    },
    {
      "components": ["switch"],
      "look": "changed",
      "was": "In Light the thumb of a switch that is off was white.",
      "now": "It is ink grey (--ink-500), as in Dark.",
      "keep": {
        "css": "[data-slot=\"switch\"] { --au-switch-thumb-off: light-dark(var(--card), var(--ink-500)); --au-switch-spinner-off: var(--au-switch-on, var(--au-selected)); }"
      },
      "story": "components-choice-switch--thumb-while-off",
      "design": ["fields", "forms"]
    },
    {
      "components": ["switch"],
      "look": "changed",
      "was": "At size xl the label stood 5px above the middle of its track, at lg 1px.",
      "now": "Label and track share one middle.",
      "keep": {
        "none": "defect",
        "why": "The two were never meant to stand apart."
      },
      "story": "components-choice-switch--states",
      "design": ["fields"]
    },
    {
      "components": ["toggle-pill", "drill-link", "pill-class"],
      "look": "same",
      "why": "The counter carries a data-slot, a story shows the row beside a title, and the hit area pads its capsule by 5px, so nothing moves."
    }
  ]
}
```

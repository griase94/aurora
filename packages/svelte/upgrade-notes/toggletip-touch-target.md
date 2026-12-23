# Toggletip no longer makes its row taller on a touch screen

- The info mark keeps its size under a finger; a 44px target lies invisibly around it. Rows
  with a mark are less tall on touch screens, and the bubble opens 6px closer to the mark.
- Find: `grep -rn "<Toggletip" src`.
- Decide: where another control stands within 12px of the mark, pass `touchTarget="box"`; it
  brings the larger box back. For a whole app: `:root { --au-toggletip-touch-box: 44px }`.
- Check: on a phone, tap the mark and the controls beside it.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "toggletip"
      ],
      "look": "changed",
      "was": "On a touch screen the box of the info mark was 44px and made its row taller.",
      "now": "The mark keeps its size, and an invisible target of 44px lies around it.",
      "keep": {
        "css": "@media (pointer: coarse) { [data-slot=\"toggletip-trigger\"] { --au-toggletip-touch-box: var(--au-hit-min, 44px); } }"
      },
      "design": [
        "overlays",
        "fields"
      ]
    },
    {
      "components": [
        "toggletip"
      ],
      "look": "changed",
      "was": "In the slot of a field the glyph took the slot's icon size.",
      "now": "The glyph keeps the size that belongs to the mark.",
      "keep": {
        "none": "defect",
        "why": "The glyph did not fit its circle there."
      },
      "design": [
        "fields"
      ]
    },
    {
      "components": [
        "styles"
      ],
      "look": "same",
      "why": "Only the debug drawing of hit areas changed, in whether it takes a press."
    }
  ]
}
```

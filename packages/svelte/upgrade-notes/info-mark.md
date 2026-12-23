# The info mark is easier to see, and its bubble opens above it

- `Toggletip`'s mark wears a ring and a bolder glyph instead of a pale disc. Its bubble has a
  tip that points at the mark, and it opens above the mark by default, so the field under a
  label stays in sight. Where there is no room above, it opens below.
- The disc is drawn on the button's `::before`. A background or border an app gave the
  button itself no longer shows as the mark.
- Find: `grep -rnE "<Toggletip|toggletip-(trigger|content)" src`.
- Do: replace a style on `toggletip-trigger` or `toggletip-content` by the hooks
  `--au-toggletip-mark`, `-mark-ink`, `-mark-edge`, `-surface` and `-ink`.
- Decide: `variant="solid"` for the filled disc, one look per app; `side="bottom"` where the
  bubble must open below.
- Check: tap a mark in a form on a phone, in Light and Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["toggletip"],
      "look": "changed",
      "was": "The mark was a pale disc with a thin glyph.",
      "now": "It wears a ring and a bolder glyph, and at the end of a field it lines up with the text.",
      "why": "The mark was easy to miss.",
      "keep": {
        "css": [
          "[data-slot=\"toggletip-trigger\"][data-size][data-variant=\"outline\"] { --_fill: var(--au-surface-sunken); --_ink: var(--au-ink-2); --_edge: transparent; --_fill-hover: var(--au-surface-sunken); --_edge-hover: transparent; margin-inline-end: 0; }",
          "[data-slot=\"toggletip-trigger\"][data-size][data-variant=\"outline\"]::before { scale: none; }",
          "[data-slot=\"toggletip-trigger\"][data-size][data-variant=\"outline\"][data-size] > svg { stroke-width: 2; scale: calc(12 / 14); }",
          "[data-slot=\"toggletip-trigger\"][data-size][data-variant=\"outline\"][data-size=\"sm\"] > svg { scale: calc(10 / 12); }",
          "[data-slot=\"toggletip-trigger\"][data-size][data-variant=\"outline\"][data-size=\"lg\"] > svg { scale: calc(14 / 16); }",
          "[data-slot=\"toggletip-trigger\"][data-size][data-variant=\"outline\"][data-size=\"xl\"] > svg { scale: calc(18 / 22); }"
        ]
      },
      "design": ["overlays", "fields"]
    },
    {
      "components": ["toggletip"],
      "look": "changed",
      "was": "The bubble had no tip and no line, stood 6px from the mark, and its text was a softer ink.",
      "now": "A tip points at the mark, a line runs around both, and the text is the first ink.",
      "keep": {
        "css": [
          "[data-slot=\"toggletip-content\"][data-slot] { border: 1px solid transparent; color: var(--au-toggletip-ink, var(--au-ink-2)); box-shadow: var(--au-elev-3); }",
          "[data-slot=\"toggletip-content\"][data-slot] [data-slot=\"toggletip-pointer\"] { display: none; }",
          "[data-slot=\"toggletip-content\"][data-slot][data-side=\"bottom\"] { inset-block-start: 4px; } [data-slot=\"toggletip-content\"][data-slot][data-side=\"top\"] { inset-block-start: -4px; } [data-slot=\"toggletip-content\"][data-slot][data-side=\"end\"] { inset-inline-start: 4px; } [data-slot=\"toggletip-content\"][data-slot][data-side=\"start\"] { inset-inline-start: -4px; }",
          "@media (any-pointer: coarse) { [data-slot=\"toggletip-content\"][data-slot][data-side=\"bottom\"] { inset-block-start: 10px; } [data-slot=\"toggletip-content\"][data-slot][data-side=\"top\"] { inset-block-start: -10px; } [data-slot=\"toggletip-content\"][data-slot][data-side=\"end\"] { inset-inline-start: 10px; } [data-slot=\"toggletip-content\"][data-slot][data-side=\"start\"] { inset-inline-start: -10px; } }",
          "@media (width >= 48rem) { [data-slot=\"toggletip-content\"][data-slot]:is([data-side=\"bottom\"], [data-side=\"top\"])[data-align=\"start\"] { inset-inline-start: 4px; } [data-slot=\"toggletip-content\"][data-slot]:is([data-side=\"bottom\"], [data-side=\"top\"])[data-align=\"end\"] { inset-inline-start: -4px; } }"
        ]
      },
      "design": ["overlays", "edges", "elevation"]
    },
    {
      "components": ["toggletip"],
      "look": "changed",
      "was": "The bubble opened below the mark.",
      "now": "It opens above the mark where there is room, so the field under a label stays in sight.",
      "keep": {
        "prop": {
          "component": "Toggletip",
          "name": "side",
          "value": "bottom"
        }
      },
      "design": ["overlays"]
    }
  ]
}
```

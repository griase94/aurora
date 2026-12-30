# The info mark's i has a foot and a flag

- The i in `Toggletip`'s mark is drawn as in text, with a foot and a small flag, and its strokes are lighter. It was a
  dot over a bar, both thicker than the ring. The ring, the sizes and the tap target stay as they are.
- The drawing is `svg[data-glyph="info-letter"]`; it was `info-mark`, which stays the glyph of the info status.
- Find: `grep -rnE "info-mark|toggletip-trigger" src tests`.
- Do: point a style or a test that reached the old drawing inside a `Toggletip` at the new name.
- Decide: a style that kept the mark's older, thinner i (`stroke-width: 2` and a `scale` on the trigger's `svg`) does not
  thin the new drawing. Delete it for the new i, or keep that one with the recipe below and `stroke-width='2'` in it
  instead of `3.25`, beside the `scale`.
- Check: a mark beside a label, in Light and Dark, at rest and open.

```json aurora-entry
{
  "changes": [
    {
      "components": ["toggletip"],
      "look": "changed",
      "was": "The i of the info mark was a dot over a bar, both thicker than the ring.",
      "now": "It is an i as in text, with a foot and a small flag, in strokes about as thick as the ring.",
      "why": "The old i looked heavy, and at 16px it read as a dot over a dash.",
      "keep": {
        "css": [
          "[data-slot=\"toggletip-trigger\"] > svg[data-glyph=\"info-letter\"] { background: currentColor; forced-color-adjust: none; mask: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='3.25' stroke-linecap='round'%3E%3Cpath d='M12 5h.01M12 10v9'/%3E%3C/svg%3E\") center / 100% 100% no-repeat; }",
          "[data-slot=\"toggletip-trigger\"] > svg[data-glyph=\"info-letter\"] > * { display: none; }"
        ]
      },
      "story": "components-overlays-toggletip--sizes",
      "design": ["overlays", "fields"]
    }
  ]
}
```

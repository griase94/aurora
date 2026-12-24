# A status pill has no edge; `data-aurora-status` sets it

- Before, a status pill drew a hairline in its tone round its tint. Now it is a soft fill with nothing
  round it, so a column of pills stays quieter than the names and amounts beside it. Its size, its ink
  and its tint do not change. Classification chips, counts and filter pills do not change.
- `data-aurora-status="edged"` on the root (`<html>` or `<body>`, so that dialogs get it too) or on a
  part of a page draws the edge. `custom` takes a share: `--au-status-edge: 50%`.
- Whoever asks the system for more contrast (`prefers-contrast: more`) gets the edge in every setting.
- Find: `grep -rnE "\bStatusPill\b" src`. Do: on a tinted row or a coloured ground, where the tint comes
  close to what is under it, set `edged` on that part.
- Check in Light and Dark: a list with a chosen row, and a pill on a hero or a tinted card.

```json aurora-entry
{
  "changes": [
    {
      "components": ["status-pill"],
      "look": "changed",
      "was": "A status pill drew a hairline in its tone round its tint.",
      "now": "It is a soft fill without an edge.",
      "keep": { "root": { "data-aurora-status": "edged" } },
      "story": "components-status-identity-statuspill--edge",
      "design": ["status", "edges"]
    },
    {
      "components": ["tokens"],
      "look": "same",
      "why": "One new knob that only a status pill reads."
    }
  ]
}
```

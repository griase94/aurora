# A status pill has no edge; `data-aurora-status` sets it

- Before, a status pill drew a hairline in its tone round its tint. Now it is a soft fill with nothing
  round it, so a column of pills stays quieter than the names and amounts beside it. Its size, its ink
  and its tint do not change. A ProblemFlag is such a pill and loses its hairline too. Classification
  chips, counts and filter pills never had one in their tone, and a Callout looks as before.
- `data-aurora-status="edged"` on the root (`<html>` or `<body>`, so that dialogs get it too) or on a
  part of a page draws the edge. `custom` takes a share: `--au-status-edge: 50%`.
- Whoever asks the system for more contrast (`prefers-contrast: more`) gets the edge in every setting.
- Find: `grep -rnE "\b(StatusPill|ProblemFlag)\b" src`. Do: on a card or a row with a colour of its
  own, where the tint comes close to what is under it, set `edged` on that part. A chosen row of a list
  (`row-interactive`) is pale enough as it is.
- A chip your app draws itself with the tone's edge keeps it, beside pills that have none:
  `grep -rn "tone-edge" src tests` finds it, and a test that reads the edge. Take the edge off
  there too, or give it the pill's share: `var(--au-status-edge, 0%)`.
- Check in Light and Dark: a list with a chosen row, and a pill on a hero or a tinted card.

```json aurora-entry
{
  "changes": [
    {
      "components": ["status-pill", "ProblemFlag"],
      "look": "changed",
      "was": "A status pill, and a ProblemFlag, drew a hairline in its tone round its tint.",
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

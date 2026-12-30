# The edge of a selected row and the brand's dot show in every generated brand

- These are drawn from one colour, `--au-primary-mix-source`: the edge and wash of a selected card row; what has the tone
  `brand` (the dot of a StatusPill, the bar of a BarList, a Meter or a StackedMeter, the sign of a Result, the edge of a
  Callout, a Banner or a Badge); the edge of a chosen filter with the look `tint` and of the tinted action in a BottomNav;
  and the text highlight.
- In a brand made with `createBrand` that colour stands 3:1 off the card now, in both modes; where the brand's own colour
  does not, it is a step of its ramp. A yellow or a lime (`#facc15`, `#a3e635`) takes one in Light, a navy, a slate or a
  deep red (`#1e3a8a`, `#475569`, `#b91c1c`) in Dark. An edge is a share of that colour and stays quieter.
- A brand whose colour stands off the card by itself keeps it, and so do the shipped brands. Buttons, links, tints and
  gradients do not change.
- Find: `grep -rlE "createBrand|brandStyleTag|applyBrand|data-aurora-brand" src scripts`. Do: write the stylesheet of a
  brand again with `createBrand`; until then it stays as it was, but for `brand.mail`, which is made while the app runs. A
  brand an app builds while it runs changes with the upgrade.
- Tests: a snapshot of a generated brand is written again. Find: `grep -rlE "primary-mix-source" src tests`.
- Check: a selected card row, a status and a bar with the tone `brand`, in Light for a bright brand and in Dark for a deep one.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "tokens",
        "styles",
        "entity-row",
        "status-pill",
        "bar-list",
        "meter",
        "result",
        "callout",
        "banner",
        "badge",
        "filter-chips",
        "bottom-nav"
      ],
      "look": "changed",
      "was": "In a generated brand the colour behind the edge of a selected card row, the `brand` dot and a `brand` bar could be too close to the card: yellow 1.5:1 in Light, navy 1.7:1 in Dark.",
      "now": "That colour stands 3:1 off the card.",
      "keep": {
        "manual": "Keep the brand's generated stylesheet as it is. For a brand built while the app runs that changed, set `--au-primary-mix-source: var(--au-identity)` on the element that names the brand."
      },
      "design": ["colour", "lists", "status"]
    }
  ],
  "regenerate": ["brand-css"]
}
```

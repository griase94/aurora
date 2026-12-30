# The edge of a selected row and the brand's dot show in every generated brand

- The edge and wash of a selected card row, the dot of the tone `brand` (StatusPill, Timeline), the edge of a brand-toned
  surface (`--au-primary-edge`) and the text highlight are mixed from `--au-primary-mix-source`. In a brand made with
  `createBrand` that colour stands 3:1 off the card now, in both modes; where the brand's own colour does not, it is a step
  of its ramp. A yellow or a lime (`#facc15`, `#a3e635`) takes one in Light, a navy, a slate or a deep red (`#1e3a8a`,
  `#475569`, `#b91c1c`) in Dark.
- A brand whose colour stands off the card by itself keeps it, and so do the shipped brands. Buttons, links, tints and
  gradients do not change.
- Find: `grep -rlE "createBrand|brandStyleTag|applyBrand|data-aurora-brand" src scripts`. Do: write the stylesheet of a
  brand again with `createBrand`; until then it stays as it was. A brand an app builds while it runs changes with the
  upgrade.
- Tests: a snapshot of a generated brand is written again. Find: `grep -rlE "primary-mix-source" src tests`.
- Check: a selected card row and a status with the tone `brand`, in Light for a bright brand and in Dark for a deep one.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "tokens",
        "styles",
        "entity-row",
        "status-pill",
        "timeline"
      ],
      "look": "changed",
      "was": "In a generated brand the edge of a selected card row and the `brand` dot could be too close to the card: yellow 1.5:1 in Light, navy 1.7:1 in Dark.",
      "now": "They are mixed from a colour that stands 3:1 off the card.",
      "keep": {
        "manual": "Keep the brand's generated stylesheet as it is. For a brand built while the app runs that changed, set `--au-primary-mix-source: var(--au-identity)` on the element that names the brand."
      },
      "design": ["colour", "lists"]
    }
  ],
  "regenerate": ["brand-css"]
}
```

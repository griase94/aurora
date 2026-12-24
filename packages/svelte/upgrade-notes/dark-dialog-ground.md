# Dialogs in Dark are a shade darker, so muted text on them reads

- In Dark a menu, a popover, a dialog and a sheet lay a white step on the overlay surface. A dialog's
  step was 8.5 % and took muted text on it to 4.34:1, under the 4.5:1 that text needs. It is 6 % now,
  the step of a menu, and the text holds 4.7:1. Light does not change.
- In a brand made with `createBrand` the overlay surface itself was lighter than in the default brand,
  and muted text fell to 4.1:1 on a dialog and 4.4:1 in a menu. It now stops at the default brand's
  lightness. The shipped `neutral` brand moves with the upgrade.
- `checkContrast` measures text, the focus ring and the edge of a control on both lifted planes, so a
  brand that passed can report a pair it always missed. Such a result carries `film`, the step it was
  measured under.
- Do: write the brand's stylesheet again with `createBrand`. If a hand-written brand reports a pair
  with a `film`, darken `--au-surface-overlay` in Dark or lower that step.
- Find: `grep -rnE "elev-4-surface|surface-overlay" src`, for a ground of your own made to match a dialog.
- Check: a dialog, a sheet and a menu with muted text, in Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "In Dark a dialog and a sheet were lighter than a menu, and in a generated brand every floating surface was lighter than in the default brand.",
      "now": "A dialog and a sheet have the lightness of a menu, and a generated brand's floating surfaces that of the default brand.",
      "keep": {
        "none": "accessibility",
        "why": "Muted text on the lighter surface measured under 4.5:1."
      },
      "design": ["colour", "elevation", "overlays"]
    }
  ],
  "regenerate": ["brand-css"]
}
```

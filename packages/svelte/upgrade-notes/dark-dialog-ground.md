# In Dark, dialogs and a generated brand's menus are a shade darker, so muted text on them reads

- In Dark a menu, a popover, a dialog and a sheet lay a white step on the overlay surface. A dialog's
  step was 8.5 % and took muted text on it to 4.34:1, under the 4.5:1 that text needs. It is 6 % now,
  the step of a menu, and the text holds 4.7:1. Light does not change.
- In a brand made with `createBrand` the overlay surface itself was lighter than in the default brand,
  and muted text fell to 4.1:1 on a dialog and 4.4:1 in a menu. It now stops at the default brand's
  lightness. The shipped `neutral` brand moves with the upgrade.
- `checkContrast` measures text, marks, the focus ring and the edge of a control on both lifted planes, so
  a brand that passed can report a pair it always missed. Such a result carries `film`, the step it was
  measured under. A step written in a way the check cannot read is an error that names the role.
- Do: write the brand's stylesheet again with `createBrand`. If a hand-written brand reports a pair
  with a `film`, darken `--au-surface-overlay` in Dark or lower that step.
- Find: `grep -rnE "0?\.085|8\.5%" src`, for a ground of your own that copied the dialog's step as a value, and the
  hex value of a dialog in Dark if you wrote one down. Use `--au-elev-4-surface` over
  `--au-surface-overlay` there. A place that already uses the two needs nothing.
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

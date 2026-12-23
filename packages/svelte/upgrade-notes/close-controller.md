# Dialog and Sheet close the same way

- A Sheet whose `open` stays true after the close (a function binding, or `bind:open` that
  `onOpenChange` sets back) stays open for every gesture and asks each time. Before, the second
  Back left the page.
- Find: `grep -rnE "<(Sheet|BottomSheet)\.Root" src`, and look for a guard for unsaved input.
- Decide: a one-way `open={x}` cannot refuse, as before; a sheet that must refuse binds.
- The buttons in the footers take their height from `--au-control-h-md`. An app that retuned
  that token, or renders a dialog in place inside a table row, sees them follow it.
- Check: type into such a sheet, then try Esc, the X, the scrim and Back twice each.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "ConfirmDialog",
        "dialog",
        "sheet"
      ],
      "look": "changed",
      "was": "The buttons of a ConfirmDialog and the footers' own Close were 44 px high whatever `--au-control-h-md` said.",
      "now": "They take their height from `--au-control-h-md`: the same 44 px unless the app or a row scope sets it.",
      "keep": {
        "css": [
          "[data-slot=\"dialog-footer\"]:has(> [data-testid=\"confirm-dialog-confirm\"]) > [data-button-size], :is([data-slot=\"dialog-footer\"], [data-slot=\"sheet-footer\"]) > :is([data-slot=\"dialog-close\"], [data-slot=\"sheet-close\"])[data-button-size=\"md\"] { --au-control-h-md: 2.75rem; }"
        ]
      },
      "design": [
        "overlays",
        "buttons"
      ]
    },
    {
      "components": [
        "overlay"
      ],
      "look": "same",
      "why": "The rules for closing and the portal target became shared modules; no markup, class or style of an overlay changed there."
    }
  ]
}
```

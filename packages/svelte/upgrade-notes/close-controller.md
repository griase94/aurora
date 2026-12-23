# Dialog and Sheet close the same way

- A Sheet whose `open` stays true after the close (a function binding, or `bind:open` that
  `onOpenChange` sets back) stays open for every gesture and asks each time. Before, the second
  Back left the page.
- Find: `grep -rnE "<(Sheet|BottomSheet)\.Root" src`, and look for a guard for unsaved input.
- Decide: a one-way `open={x}` cannot refuse, as before; a sheet that must refuse binds.
- The buttons in the footers take their height from `--au-control-h-md`. An app that retuned
  that token, or renders a dialog in place inside a table row, sees them follow it.
- Check: type into such a sheet, then try Esc, the X, the scrim and Back twice each.

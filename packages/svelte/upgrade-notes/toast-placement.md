# A toast stands beside the page on a very wide window

- Where the window is much wider than the page, a toast at an end corner now stands right
  beside the `PageShell` column instead of in the window's far corner. It also clears a docked
  `SelectionBar` by itself.
- Find: `grep -rnE "<Toaster|--au-toast-inset" src`.
- Decide: `anchor="window"` on the Toaster keeps the corner at every width. Drop an
  `--au-toast-inset` that only made room for a SelectionBar.
- Check: raise a toast at 1440 and at 3440, and once with rows selected.

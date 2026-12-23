# Toasts show their tone in a panel

- Toasts look different by default: the tone fills the start of the toast. `toastFace` on
  `AuroraRoot` picks `panel` (default), `tint` or `quiet` for the app, `face` on `Toaster` for
  one toaster.
- Find: `grep -rnE "<AuroraRoot|<Toaster|data-icon" src`.
- Decide: `<AuroraRoot toastFace="tint">` brings the former look back for the whole app, with
  the glyph now centred in its tile.
- A typed toast with an action puts the action under the text at the usual toast width, so it
  is taller than before. App CSS on a toast's `[data-icon]` needs a look.
- Check: one toast of each tone, one with an action, and screenshot tests with a toast in them.

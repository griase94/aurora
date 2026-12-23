# A long dialog scrolls right up to its header and footer

- `Dialog.Body` holds the gap to the footer in its own padding, `Dialog.Header` the 16px below
  it, so content is no longer cut off short of their lines. At rest nothing moves.
- Find: `grep -rnE "Dialog\.?(Body|Header)" src`, and look for a class on it, also on a later line.
- Do: only where that class sets a bottom padding or margin (`pb-0`, `py-2`, `mb-0`). It
  replaces the 16px: add 16px to a bottom padding, or drop the class.
- The X sits on the title's line everywhere: 4px lower and 4px further in on a Sheet (from the
  top 20px lower), 5 to 9px higher in a dialog on a short screen.
- On a phone whose status bar lies over the page, the X of a `fullscreen` dialog and the title
  and X of a Sheet from the side keep clear of it. Drop an `env(safe-area-inset-top)` of the
  app's own there, and a `p-0` on such a Sheet, which would undo it.
- Check: open the longest form in a dialog, scroll it, and look at both lines.

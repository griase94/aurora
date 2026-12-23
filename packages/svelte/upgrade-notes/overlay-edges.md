# A long dialog scrolls right up to its header and footer

- `Dialog.Body` holds the 16px to the footer in its own padding, `Dialog.Header` the 16px below
  it, so content is no longer cut off short of their lines. At rest nothing moves.
- Find: `grep -rnE "<Dialog\.(Body|Header)[^>]*class" src`.
- Do: only where such a class sets padding or a margin (`pb-0`, `py-2`, `mb-0`). It replaces
  that 16px: add 16px to a bottom padding, or drop the class.
- The X sits on the title's line everywhere: a few pixels lower in a Sheet and a BottomSheet,
  higher in a dialog on a short screen. In a `fullscreen` dialog it keeps clear of a phone's
  status bar, and the title moves by up to 6px. In a Sheet from the side both keep clear of it.
- Check: open the longest form in a dialog, scroll it, and look at both lines.

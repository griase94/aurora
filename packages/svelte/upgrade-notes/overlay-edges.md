# A long dialog scrolls right up to its header and footer

- `Dialog.Body` now holds the 16px to the header and the footer in its own padding, so content
  is no longer cut off short of their lines. At rest nothing moves.
- Find: `grep -rnE "<Dialog\.Body[^>]*class" src`.
- Do: only where such a class sets vertical padding or margin (`py-0`, `pt-2`, `my-0`). It
  replaces that 16px: add 16px to the value, or drop the class.
- In a Sheet and a BottomSheet the X sits a few pixels lower, on the title's line.
- Check: open the longest form in a dialog, scroll it, and look at both lines.

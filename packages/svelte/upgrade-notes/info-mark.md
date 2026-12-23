# The info mark is easier to see, and its bubble opens above it

- `Toggletip`'s mark wears a ring and a bolder glyph instead of a pale disc. Its bubble has a
  tip that points at the mark, and it opens above the mark by default, so the field under a
  label stays in sight. Where there is no room above, it opens below.
- The disc is drawn on the button's `::before`. A background or border an app gave the
  button itself no longer shows as the mark.
- `Toggletip`, `Tooltip` and `OverlayScope` load their own stylesheets. Before, a build could
  leave them out, and the mark and the bubble showed without any surface.
- Find: `grep -rnE "<Toggletip|toggletip-(trigger|content)|(toggletip|tooltip|overlay)\.css" src`.
- Do: replace a style on `toggletip-trigger` or `toggletip-content` by the hooks
  `--au-toggletip-mark`, `-mark-ink`, `-mark-edge`, `-surface` and `-ink`. Drop imports of the
  three stylesheets by name.
- Decide: `variant="solid"` for the filled disc, one look per app; `side="bottom"` where the
  bubble must open below.
- Check: tap a mark in a form on a phone, in Light and Dark.

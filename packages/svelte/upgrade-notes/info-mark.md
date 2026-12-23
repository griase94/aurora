# The info mark is easier to see, and its bubble opens above it

- `Toggletip`'s mark wears a ring and a bolder glyph instead of a pale disc. Its bubble has a
  tip that stands on the mark, and it opens above the mark by default, so the field under a
  label stays in sight. Where there is no room above, it opens below.
- `Toggletip`, `Tooltip` and `OverlayScope` load their own stylesheets. Before, a build could
  leave them out, and the mark and the bubble showed without any surface.
- Find: `grep -rnE "<Toggletip|toggletip\.css|tooltip\.css" src`.
- Decide: `variant="tint"` or `variant="solid"` for another look, one per app; `side="bottom"`
  where the bubble must open below. Drop imports of the two stylesheets by name.
- Check: tap a mark in a form on a phone, in Light and Dark.

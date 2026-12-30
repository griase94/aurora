# Kept looks that were lost on the page show again

- Some recipes of `aurora-upgrade` were exactly as strong as the part's own rule, so they lost
  wherever the part's stylesheet loaded after the app's. An app that keeps one of these looks sees it
  again after `pnpm exec aurora-upgrade apply`: `overlay-motion.3` (a scrim and the step back take
  150 ms), `overlay-motion.4` (a tooltip's corner and start), `page-frame.1` (a notice's room), `plain-fields.1` and `.2` (compact fields, the error mark), `choice-controls.7` (the type of
  small and very large radio labels), `form-defaults-two.4` (the row gap of a hero pair) and
  `frame-structure.1`, `.2` (its menu button; in a bar with a `scope` its search and brand take today's place), `.4` to `.7`, `.13` and `.14` (parts of the
  frame).
- Find: `grep -rnE "(overlay-motion\.[34]|page-frame\.1|plain-fields\.[12]|choice-controls\.7|form-defaults-two\.4|frame-structure\.([124567]|1[34])):" src --include=aurora-keep.css`.
- Decide, for each hit: is the older look still wanted, now that it is seen? If not,
  `pnpm exec aurora-upgrade take <look>`.
- Check: open one of the parts named by a hit, in Light and Dark.

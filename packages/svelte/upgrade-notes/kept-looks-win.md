# Kept looks that were lost on the page show again

- Some recipes of `aurora-upgrade keep` had the same selector as the part's own rule, so they lost
  wherever the part's stylesheet loaded after the app's. An app that keeps one of these looks sees it
  again after `aurora-upgrade apply`: `overlay-motion.3` (a scrim comes in 150 ms), `overlay-motion.4`
  (the tooltip's corner and start), `plain-fields.1` (the spacing of compact fields),
  `frame-structure.1`, `.2`, `.4`, `.5`, `.6`, `.7` and `.14` (parts of the frame).
- Find: `grep -nE "overlay-motion\.[34]:|plain-fields\.1:|frame-structure\.(1|2|4|5|6|7|14):" src/aurora-keep.css`.
- Decide, for each hit: does the app still want the older look, now that it is seen? If not,
  `pnpm exec aurora-upgrade take <look>`.

```json aurora-entry
{ "skills": true }
```

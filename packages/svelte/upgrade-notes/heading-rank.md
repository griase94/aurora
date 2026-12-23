# A section's heading inside a Dialog or Sheet stands one rank below the title

- `Fieldset.Root variant="section"` inside a `Dialog` or `Sheet` heads its fields with a caps
  label and a line (13 px, `heading="caps"`) instead of a section title in the size of the
  dialog's own. Its heading is an `h3` there unless `headingLevel` is set, and two sections
  stand closer. On a page nothing changes, except that a disabled section's heading is quiet.
- Find: `grep -rnE 'variant="section"' src`, the ones inside a Dialog or Sheet.
- Decide: keep the old look with `heading="title"` on the `Fieldset.Root`. `heading="lead"` is a
  step between, without a line. A `Fieldset.Legend` with a size class of its own there gets
  `heading="title"` too, or it stays in capitals.
- Do: a test or a style that looks for the `h2` in a dialog names `h3`, or sets
  `headingLevel={2}`.
- A section with an `error` text shows one icon, at the sentence; the one before its heading stays
  for a section that is only marked `invalid`.
- The error mark in a smart field is as large as the one in a plain field and stands on the same
  line (16 px, 12 px from the edge); it was 14 and 2 px further in.
- Check: a dialog with two headed groups, on a phone.

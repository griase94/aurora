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

```json aurora-entry
{
  "changes": [
    {
      "components": ["fieldset"],
      "look": "changed",
      "was": "Inside a Dialog or a Sheet a section's heading was as large as the title of the dialog.",
      "now": "It is a caps label with a line, one rank below the title, and two sections stand closer.",
      "why": "Two headings of one size gave a dialog no title.",
      "keep": {
        "prop": {
          "component": "Fieldset.Root",
          "name": "heading",
          "value": "title"
        }
      },
      "design": ["forms", "type"]
    },
    {
      "components": ["fieldset"],
      "look": "changed",
      "was": "The heading of a disabled section had the ink of an active one, and a section with an error sentence showed two icons.",
      "now": "The heading is quiet, and the icon stands at the sentence only.",
      "keep": {
        "none": "defect",
        "why": "A disabled part has to look disabled, and one error has one sign."
      },
      "design": ["forms"]
    },
    {
      "components": ["smart-field"],
      "look": "changed",
      "was": "The error mark of a smart field was 14px and stood 2px further in than that of a plain field.",
      "now": "Both are 16px and stand on one line.",
      "keep": {
        "css": [
          ".smart-alert.smart-alert { place-items: center; }",
          ".smart-alert.smart-alert svg { width: 0.875rem; height: 0.875rem; }",
          ".smart-status.smart-status.smart-status[data-s=\"alert\"] { translate: none; }"
        ]
      },
      "design": ["fields"]
    },
    {
      "components": ["dialog"],
      "look": "same",
      "why": "It tells the parts inside that they stand in a dialog; nothing of its own changed."
    }
  ]
}
```

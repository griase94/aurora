# Long words and labels stay inside feedback and small overlays

- What changed: a word or a button label longer than its box now breaks or wraps inside `Callout`,
  `EmptyState`, `Checklist`, `ErrorSummary` and the footer of a `Popover`; `size="sm"` Buttons in
  them wrap too. The field of a `ConfirmDialog` with `requireTyped` is as wide as the dialog. A
  `compact` Callout keeps 8rem for its sentence and puts actions that do not fit under it, a
  single one too. A `Popover` without a Header, Body or Footer is never taller than the room
  beside its anchor and scrolls. A `Skeleton` takes the width there is, and 4rem in a parent as
  wide as its content. The fix links of a `Checklist` stand under their texts where text and link
  share less than 25rem (a list of about 27.5rem), and beside them in a wider list, where a long
  one wraps. A `Tooltip` that is `open` from the start shows. A press on a field while a
  `Toggletip` is open leaves focus in that field.
- Find: `grep -rnE "requireTyped|<Callout[^>]* compact|<Popover.Content|<Skeleton" src`.
- Decide: a loose Popover that draws something outside its own edge gets
  `class="overflow-visible"`. A Skeleton in a flex row that shall not fill it gets a width class
  (`w-24`), or its neighbours get `shrink-0`. A width or a `max-h-*` class you added against one
  of these faults can go.
- Check: the compact callouts with an action at 390 px, and a tall Popover in a low window.

```json aurora-entry
{
  "changes": [
    {
      "components": ["ConfirmDialog"],
      "look": "changed",
      "was": "The field for the typed phrase was as wide as the phrase.",
      "now": "It is as wide as the dialog's column, like every other field.",
      "keep": {
        "none": "defect",
        "why": "A control fills its row; the short field stood lost in the dialog."
      },
      "story": "patterns-confirm--typed",
      "design": ["overlays"]
    },
    {
      "components": ["callout"],
      "look": "changed",
      "was": "In a compact callout two actions left the sentence a column of a few letters; a long label ran out of the box, and right to left the link arrow pointed against the text.",
      "now": "The sentence keeps 8rem and the actions wrap under it, a long label wraps, and the arrow points along the text.",
      "keep": {
        "none": "defect",
        "why": "The sentence could not be read and the label was cut."
      },
      "story": "components-feedback-callout--long-words"
    },
    {
      "components": ["popover"],
      "look": "changed",
      "was": "A popover without parts was as tall as its content, also below the window's end, a long label in the footer was cut, and a long word in the title broke without a hyphen.",
      "now": "It ends in the room beside its anchor and scrolls, the label wraps, and the title breaks at a syllable, as in the sheet.",
      "keep": {
        "none": "defect",
        "why": "What stood below the window could not be reached."
      },
      "story": "components-overlays-popover--long-words",
      "design": ["overlays"]
    },
    {
      "components": ["empty-state", "checklist", "field-messages"],
      "look": "changed",
      "was": "A word or a label longer than the column stood out of it, and right to left the rows of an ErrorSummary lost their indent.",
      "now": "It breaks inside the column, and the indent is on the reading side.",
      "keep": {
        "none": "defect",
        "why": "The words were cut or lay over their neighbours."
      }
    },
    {
      "components": ["checklist"],
      "look": "changed",
      "was": "Each row of a narrow checklist put its fix link beside or under the text by the link's own length.",
      "now": "Where text and link share less than 25rem every link stands under its text, above that beside it.",
      "keep": {
        "none": "defect",
        "why": "Two rows of one list were laid out in two ways."
      },
      "story": "components-feedback-checklist--states"
    },
    {
      "components": ["combobox"],
      "look": "changed",
      "was": "In a low window the list of a Combobox scrolled inside a surface that scrolled too.",
      "now": "The list ends in the room beside the field, so only the list scrolls.",
      "keep": {
        "none": "defect",
        "why": "Two scrollers in one another hid the last options."
      }
    },
    {
      "components": ["tooltip"],
      "look": "changed",
      "was": "A tooltip that was open from the start stood above the window, out of sight.",
      "now": "It stands beside its trigger.",
      "keep": {
        "none": "defect",
        "why": "Nobody could see it."
      },
      "story": "components-overlays-tooltip--states",
      "design": ["overlays"]
    },
    {
      "components": ["dialog"],
      "look": "same",
      "why": "Only the caption of the Handbook's specimen frame changed; no app renders it."
    },
    {
      "components": ["skeleton"],
      "look": "changed",
      "was": "In a flex row or in a parent as wide as its content a skeleton was 0px wide.",
      "now": "It takes the width there is, and 4rem where the parent gives none.",
      "keep": {
        "none": "defect",
        "why": "Nothing showed while the content loaded."
      },
      "story": "components-feedback-skeleton--shrinking-parents"
    },
    {
      "components": ["button"],
      "look": "same",
      "why": "A new class list for containers; the Button itself is unchanged."
    },
    {
      "components": ["toggletip"],
      "look": "same",
      "why": "Only where focus goes when the bubble closes changed."
    }
  ]
}
```

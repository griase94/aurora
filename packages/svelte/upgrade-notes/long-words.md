# Long words stay inside options, chips and links, and OptionGrid pairs by its own width

- An OptionGrid's option breaks a word that is too long for it. Before, the word ran out of its
  card. On a page with a `lang` a word of twelve letters or more is also hyphenated where that
  fills the line. A filter chip cuts its label with "…" at the end of its row and shows the whole
  label as a tooltip; before, a long chip ran out of a narrow row. The label of a DrillLink or a
  QuietAction breaks a word that is longer than its column.
- An OptionGrid stands in two columns once the grid itself is 22.5rem wide. Before, the window
  decided (two from 640 px), so a grid in a narrow dialog or side panel on a large screen was
  squeezed into two columns, and a wide one on a small screen stayed in one. In a parent that
  shrinks to its content (`w-fit`, an inline block, a popover without a width) the grid is one
  column: give that parent a width to pair the options.
- Find: `grep -rn "<OptionGrid" src`.
- Check: each OptionGrid in a dialog, a sheet or a side panel, at phone width and on a desktop.
  Where it must stay in one column, pass `columns={1}`.

```json aurora-entry
{
  "changes": [
    {
      "components": ["connection-status"],
      "look": "changed",
      "was": "An offline label longer than its column ran out of the page.",
      "now": "It ends in an ellipsis inside the pill, and a tooltip holds all of it.",
      "keep": {
        "none": "defect",
        "why": "The page scrolled sideways on a phone."
      },
      "story": "components-status-identity-connectionstatus--long-content",
      "design": ["status"]
    },
    {
      "components": ["option-grid"],
      "look": "changed",
      "was": "The options stood in two columns from a window width of 640 px.",
      "now": "They stand in two columns where the grid itself is at least 22.5rem wide.",
      "keep": {
        "manual": "Pass `columns={1}` to a grid that must stay in one column."
      },
      "story": "components-choice-optiongrid--long-words",
      "design": ["fields"]
    },
    {
      "components": ["option-grid"],
      "look": "changed",
      "was": "A word longer than its option ran out of the card.",
      "now": "It breaks inside the option.",
      "keep": {
        "none": "defect",
        "why": "The word was painted over the next option."
      },
      "story": "components-choice-optiongrid--long-words",
      "design": ["fields"]
    },
    {
      "components": ["drill-link"],
      "look": "changed",
      "was": "A word longer than the link's column ran out of it.",
      "now": "It breaks inside the label.",
      "keep": {
        "none": "defect",
        "why": "The end of the word was cut or painted over its neighbour."
      },
      "story": "components-actions-drilllink--long-words",
      "design": ["navigation"]
    },
    {
      "components": ["FilterChips", "toggle-pill", "multiselect-chip"],
      "look": "changed",
      "was": "A chip with a long label ran out of its row.",
      "now": "The label ends in an ellipsis inside the chip, and a tooltip holds all of it.",
      "keep": {
        "none": "defect",
        "why": "The end of the chip, its counter or its × could not be seen or reached."
      },
      "story": "components-choice-filterchips--long-labels",
      "design": ["lists"]
    },
    {
      "components": ["_shared"],
      "look": "same",
      "why": "A helper sets the tooltip of a label that is cut; the chips' entry above says what is seen."
    }
  ]
}
```

# A scrolling chip row asks its own width, not the window's

- FilterChips with `allowFive` or `layout="scroll"` (the quick rows and view chips of a list too): the row stands
  in one line that scrolls while it is narrower than 34rem, and wraps from there. It switched at a window of 40rem
  before, so a list in a narrow column of a wide window wrapped onto many lines. On a phone held upright nothing
  changes.
- Such a row holds its chips in one more element, `data-slot="filter-chips-line"`. The group (`role="radiogroup"` or
  `"group"`, `data-slot="filter-chips"`) still scrolls and still carries `data-overflow`.
- A row that fits its box no longer scrolls by its own end padding.
- In a scrolling row a label longer than the row is no longer cut: it scrolls into view.
- Such a row clips at every width now. It has 12px of room for the chosen chip's glow above and below, taken back by its
  margin; as the last child of a box with `overflow-y: auto` it adds up to 12px of scroll there, on a wide screen too.
- So the box of the group is larger than its chips at every width: by 12px above, below and at the start (4px there while chips are hidden), and by 4px at
  the end. The chips themselves have 4px less room than the row's column.
- Find: `grep -rnE "allowFive|layout=.scroll|<(QueryRow|ViewTabs|ListHead)|filter-chips|radiogroup.*(children|> )" src tests`.
- Do: a test or a style that reads the chips as direct children of the group goes one element deeper, and one that measures the group
  (`data-slot="filter-chips"`) measures the chips instead: the group's box has moved, the chips have not.
- Check: a list with quick filters beside a detail pane.

```json aurora-entry
{
  "changes": [
    {
      "components": ["FilterChips", "chip-row-class", "segmented-control"],
      "look": "changed",
      "was": "A scrolling chip row wrapped in a window from 40rem on, in a narrow column too.",
      "now": "It wraps from 34rem of its own width; under that it is one line that scrolls.",
      "keep": {
        "manual": "Leave out `allowFive`, or use `layout=\"wrap\"`, where a row in a narrow column should wrap. The quick rows of QueryRow and ListHead and the view chips of ViewTabs follow the new rule.",
        "find": "\\ballowFive\\b|layout=[\"']scroll[\"']|<(QueryRow|ViewTabs|ListHead)\\b"
      },
      "story": "components-choice-filterchips--own-width",
      "design": ["lists"]
    }
  ]
}
```

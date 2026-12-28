# A scrolling chip row asks its own width, not the window's

- FilterChips with `allowFive` or `layout="scroll"` (the quick rows and view chips of a list too): the row stands
  in one line that scrolls while it is narrower than 34rem, and wraps from there. It switched at a window of 40rem
  before, so a list in a narrow column of a wide window wrapped onto many lines. On a phone held upright nothing
  changes.
- Such a row holds its chips in one more element, `data-slot="filter-chips-line"`. The group (`role="radiogroup"` or
  `"group"`, `data-slot="filter-chips"`) still scrolls and still carries `data-overflow`.
- A row that fits its box no longer scrolls by its own end padding.
- In a scrolling row a label longer than the row is no longer cut: it scrolls into view.
- Find: `grep -rnE "allowFive|layout=.scroll|filter-chips|radiogroup.*(children|> )" src tests`.
- Do: a test or a style that reads the chips as direct children of the group goes one element deeper.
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
        "manual": "Leave out `allowFive`, or use `layout=\"wrap\"`, where a row in a narrow column should wrap.",
        "find": "\\ballowFive\\b|layout=[\"']scroll[\"']"
      },
      "story": "components-choice-filterchips--own-width",
      "design": ["lists"]
    }
  ]
}
```

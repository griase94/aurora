# A filter shows a whole range of amounts, and says why it refuses one

- A range of large amounts or dates wraps in the filter button, the filter menu and the chips of the
  search field. Its upper end was cut before. A long name still ends in an ellipsis.
- A suggestion of the search and the note about a hidden match take a second line before they are cut.
- `money-range`: "from" above "to" says so whichever end changed. Only a change of "to" did before; the
  list kept the old filter without a word.
- `entity`: the option the arrow keys mark stays in view in a long list.
- Find: `grep -rnE "facet-trigger|list-query-token" src tests`.
- Do: a style or a test that expects a fixed height of these chips uses a minimum height.
- Check: a money filter from 1,234,567.89 to 2,345,678.90 at 320 px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-query"],
      "look": "changed",
      "was": "The upper amount of a large range ended in an ellipsis in the filter button, the filter menu and the search chips.",
      "now": "The range wraps and stands whole. Names are still cut at the same length.",
      "keep": { "none": "defect", "why": "A cut amount is a wrong amount." },
      "story": "components-data-display-list-query-facettrigger--long-values",
      "design": ["lists"]
    }
  ]
}
```

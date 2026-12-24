# A filter shows a whole range of amounts, and says why it refuses one

- A range of large amounts or dates wraps in the filter button, the filter menu and the chips of the
  search field. Its upper end was cut before. A long name there still ends in an ellipsis on one line.
- A name in a suggestion of the search field, and the value in the note about a hidden match, take a
  second line before they are cut. They were cut after one.
- `money-range`: "from" above "to" says so whichever end changed, on both fields, and the message goes
  with the next key. Only a change of "to" did before; the list kept the old filter without a word.
- `money-range` fixes a wrong reading that came with the fields in the app's own currency: a group that
  starts with a zero (`0,250` in English, `0.250` in German) was applied as 250. It is refused now, as
  are two pasted cells (`12` tab `500`) and groups that are not threes. No amount changes that the field
  showed as typed. An amount over 1,000,000,000,000 minor units (ten billion in a currency with
  two decimals, a trillion yen) is refused instead of vanishing from the address.
  Nothing to do in an app unless it relied on the wrong reading.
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
      "was": "The upper amount of a large range ended in an ellipsis in the filter button, the filter menu and the search chips. A suggestion and the note about a hidden match were cut after one line.",
      "now": "The range wraps and stands whole. Names in the button, the menu and the chips are still cut on one line, at the same length. A suggestion and the note about a hidden match are cut after two lines.",
      "keep": {
        "none": "defect",
        "why": "A cut amount is a wrong amount, and a name cut early cannot be told from its neighbour."
      },
      "story": "components-data-display-list-query-facettrigger--long-values",
      "design": ["lists"]
    },
    {
      "components": ["engines"],
      "look": "same",
      "why": "The largest amount an address carries moved to a file of its own; its value is the same."
    }
  ]
}
```

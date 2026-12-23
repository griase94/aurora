# A facts label stays whole in a narrow card

- In a card between 15 and 20rem wide, a `FactsTable` label and the label of a `FactsRow` that ends on
  the ruler take the width they need, up to `labelWidth`. Before, the label column was 6.5rem
  there and a long label broke inside the word.
- Labels in one narrow table can now differ in width; the values still end on one edge. A `FactsRow` with
  `align="start"` keeps its fixed column. From 20rem and under 15rem the columns stay as they were.
- The label of a `FactsRow` now hyphenates at every width, as the ones of `FactsTable` do, where the
  page names a language: a word longer than the column gets a hyphen instead of running past it.
- Nothing to do in an app.
- Check: a detail page with long labels at 320 and 390 px.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "facts-table"
      ],
      "look": "changed",
      "was": "In a card between 15 and 20rem wide a long label broke inside the word for its last letter, beside a value with room to spare.",
      "now": "The label takes the width it needs, up to `labelWidth`, and stays whole where its row's value leaves the room; a long value beside it can take a line more. A `FactsRow` label hyphenates at every width.",
      "keep": {
        "none": "defect",
        "why": "The earlier look is a word broken for one letter, or one that ran past its column."
      },
      "story": "patterns-detail-page--page",
      "design": [
        "lists"
      ]
    }
  ]
}
```

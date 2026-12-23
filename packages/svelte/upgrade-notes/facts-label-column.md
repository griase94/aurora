# A facts label stays whole in a narrow card

- In a card between 15 and 20rem wide, a `FactsTable` label and the label of a `FactsRow` that ends on
  the ruler take the width they need, up to `labelWidth`. Before, the label column was 6.5rem
  there and a long label broke inside the word.
- Labels in one narrow table can now differ in width; the values still end on one edge. A `FactsRow` with
  `align="start"` keeps its fixed column. From 20rem and under 15rem nothing changes.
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
      "now": "The label takes the width it needs, up to `labelWidth`, and stays whole where its row's value leaves the room.",
      "keep": {
        "none": "defect",
        "why": "The earlier look is a word broken for one letter."
      },
      "story": "patterns-detail-page--page",
      "design": [
        "lists"
      ]
    }
  ]
}
```

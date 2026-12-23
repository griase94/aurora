# A table inside a table keeps its own head

- The head of a table inside another table's cell keeps the ground of its own variant. Before, it
  took the ground of the outer one. A click on an element with `role="radio"`, or on its group, no
  longer opens the row.
- Find: `grep -rnE "role=.(radio|radiogroup)" src` for controls in rows that open, and tables
  rendered in a cell or an expanded row.
- Do: remove a style that repaired the inner head, and a `stopPropagation` that kept a radio's click
  from the row.
- Check: an expanded row that holds a table, and a radio in a row that opens.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "table"
      ],
      "look": "changed",
      "was": "A table inside a cell took the head ground of the table around it.",
      "now": "Every table keeps its own head ground.",
      "keep": {
        "none": "defect",
        "why": "The head of a table on its own surface turned transparent inside a plain one, and rows showed through a head that sticks with its outer table. A table that is not nested looks the same."
      },
      "design": [
        "lists"
      ]
    }
  ]
}
```

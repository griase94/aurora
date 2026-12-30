# A Table column of figures stands at the start when its head says so

- `align="start"` on a `numeric` column had no effect: head, cells and sort button stood at the end. They
  stand at the start now, a sort arrow after its label. With `align="center"` the arrow comes after the label too. A `numeric` column without `align` stays at the end.
- Only `data-align` places a cell now. Markup of your own with `data-numeric` alone needs `data-align="end"` beside it.
- Find: `grep -rnE -A6 "<Table\.(Head|Cell)" src | grep -E "align="`, and `grep -rn "data-numeric" src`.
- Decide: drop `align="start"` where the column looked right at the end.
- Check: a column of dates or codes with tabular digits.

```json aurora-entry
{
  "changes": [
    {
      "components": ["table"],
      "look": "changed",
      "was": "A figure column with align=\"start\" stood at the end all the same.",
      "now": "It stands at the start, its head and sort button too. The sort arrow of a centred figure column comes after its label.",
      "keep": {
        "none": "defect",
        "why": "The column's own align was ignored; without it a figure column stands at the end as before."
      },
      "design": ["lists"]
    }
  ]
}
```

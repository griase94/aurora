# Every cell of a linked Table row is a link

- In a row whose `Table.RowHeader` has an `href`, each `Table.Cell` lays a link over its content:
  a middle click and the browser's link menu work on the whole row. Links, buttons and fields
  inside a cell stand above it.
- The line above a total runs on under a pinned column. The head of a `plain` table that does not
  stick has no ground of its own.
- `--au-table-inset` is read from any ancestor now, so one that had no effect before takes effect.
- Find: `grep -rn "<Table.RowHeader" src`, and `grep -rn -e "--au-table-inset" src`.
- Do: give a cell of controls `opensRow={false}`, so that a near miss does not open the row. An
  element of your own with a click handler in a cell needs to be a button, or it lies under the
  link.
- Check: click, middle click and tab through one linked row; look at a plain table's head on its card.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "table"
      ],
      "look": "changed",
      "was": "The column head of a plain table that does not stick had the card's ground.",
      "now": "That head is transparent and shows what the table stands on.",
      "keep": {
        "css": ".au-table.au-table.au-table[data-slot=\"table\"][data-variant=\"plain\"]:not([data-sticky-head], [data-scroll=\"own\"]) thead th:not([data-pin]) { background: var(--au-table-ground); }"
      },
      "design": [
        "lists"
      ]
    },
    {
      "components": [
        "table"
      ],
      "look": "changed",
      "was": "The row lines and the line above a total broke off one pixel before the edge of a pinned column, and cells scrolled over the pinned total.",
      "now": "The lines run through, and the pinned total stays on top.",
      "keep": {
        "none": "defect",
        "why": "The gap in the line and the covered total were drawing errors."
      },
      "design": [
        "lists"
      ]
    },
    {
      "components": [
        "list-toolbar"
      ],
      "look": "same",
      "why": "A toolbar action can carry a download attribute; its classes are unchanged."
    }
  ]
}
```

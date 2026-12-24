# Table: air around two lines, a gutter that fits a phone, a pinned name that leaves room, hover only where a press counts

- A body or footer cell keeps 8 px above and below its content, 4 px in a compact table. One line stays in a row of the
  same height; two lines no longer touch the hairlines. A control without `data-control-scope="row"` makes its row
  taller now: mark its cell (`CONTROL_ROW_SCOPE`), or give the cell `opensRow={false}`.
- The padding at the sides of a cell is 12 px, in a table under 30rem 8 px and under 22rem 6 px. The inset at the edge stays.
  `--au-table-pad` can now be set on any ancestor.
- A pinned `Table.RowHeader` takes 45 % of the table at most, on two lines, then an ellipsis with the whole name as title.
  `wrap="truncate-middle"` is new, for a code whose end tells it apart.
- The hover band is drawn on rows with a link, an action, an `onclick` or a selection. `rowHover="always"` draws it on every row.
- A `plain` table with `--au-table-max-width` stands at the start of its box. `justify="center"` centres it.
- New: `tone` on `Table.Row` (`success`, `warn`, `critical`, `info`, `neutral`), a tint that hover and a pinned cell keep.
- Find: `grep -rnE "Table\.Root|--au-table-(pad|max-width)" src`.
- Decide: `rowHover="always"` for a long ledger of figures; `tone` instead of a class of your own on a row.
- Check: a table with a pinned name at 390 px, and one with two lines in a cell.

```json aurora-entry
{
  "changes": [
    {
      "components": ["table"],
      "look": "changed",
      "was": "Two lines in a cell touched the row's hairlines, columns stood 24 px apart on a phone too, a pinned name took as much of a phone as it was long, every row had a hover band, and a capped plain table stood in the middle of its card.",
      "now": "Cells have air above and below, the gutter follows the table's width, a pinned name takes 45 % at most on two lines, the hover band shows where a press does something, and a capped plain table starts under its card's title.",
      "keep": {
        "css": [
          ":root { --au-table-pad: 0.75rem; --au-table-pad-block: 0rem; --au-table-pin-max: 100vw; }",
          ".au-table [data-slot=\"table-pin-text\"] { display: contents; }",
          ".au-table[data-variant=\"plain\"] { margin-inline: auto; }",
          "@media (hover: hover) and (pointer: fine) { .au-table tbody tr[data-slot=\"table-row\"]:not([aria-disabled], [data-current], [data-tone]):hover > :is(th, td) { background-image: linear-gradient(var(--au-state-hover), var(--au-state-hover)); background-color: var(--au-table-ground); } }"
        ]
      },
      "story": "components-data-display-table--two-lines",
      "design": ["lists"]
    }
  ]
}
```

# Table: air around two lines, a gutter that fits a phone, a pinned name that leaves room, hover only where a press counts

- A body or footer cell keeps 8 px above and below its content, 4 px in a compact table. A line of text or a small status
  pill stays in a row of the same height; two lines no longer touch the hairlines. Content taller than 24 px makes its
  row taller now: mark the cell of a control with `CONTROL_ROW_SCOPE`.
- The padding at the sides of a cell is 12 px, in a table under 30rem 8 px and under 22rem 6 px. The inset at the edge stays.
  `--au-table-pad` can now be set on any ancestor.
- In a table that would scroll, a pinned `Table.RowHeader` asks for 45 % of it at most, on two lines, then an ellipsis with
  the whole name as title. While the table fits, the name is never cut and takes as many lines as it needs. Before, it wrapped down to its longest word. Give a pinned header that holds a control or a detail line `wrap="wrap"`: it is never cut.
  `wrap="truncate-middle"` is new, for a code whose end tells it apart.
- The hover band is drawn on rows with a link, an action, an `onclick` or a selection. `rowHover="always"` draws it on every row.
  It lies on the library's cells: a plain `<td>` in a `Table.Row` has none, so make it a `Table.Cell`.
- A `plain` table with `--au-table-max-width` stands at the start of its box. `justify="center"` centres it.
- A cell whose text is cut has the whole text as its `title`, in every column with `wrap="truncate"` too; a `title` of your own
  stays. A test that looks a cell up by its title may find more than before.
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
      "was": "Two lines in a cell touched the row's hairlines, columns stood 24 px apart on a phone too, a pinned name on one line took as much of a phone as it was long and another wrapped down to its longest word, every row had a hover band, and a capped plain table stood in the middle of its card.",
      "now": "Cells have air above and below, the gutter follows the table's width, in a table that scrolls a pinned name takes 45 % at most on two lines, the hover band shows where a press does something, and a capped plain table starts under its card's title.",
      "keep": {
        "css": [
          ":root { --au-table-pad: 0.75rem; --au-table-pad-block: 0rem; --au-table-pin-max: 100vw; }",
          ".au-table.au-table.au-table.au-table.au-table.au-table [data-slot=\"table-pin-text\"] { display: contents; overflow-wrap: inherit; white-space: inherit; }",
          ".au-table.au-table[data-variant=\"plain\"]:not([data-justify]) { margin-inline: auto; }",
          "@media (hover: hover) and (pointer: fine) { .au-table tbody tr[data-slot=\"table-row\"]:not([aria-disabled], [data-tone]):hover > :is(th, td) { background-image: linear-gradient(var(--au-state-hover), var(--au-state-hover)); background-color: var(--au-table-ground); } }"
        ]
      },
      "story": "components-data-display-table--two-lines",
      "design": ["lists"]
    }
  ]
}
```

# A table row's controls are 32 px, and the row keeps 40

- In a `Table`, the controls of a body or footer cell with `data-control-scope="row"` are 32 px high with a mouse, a default
  `Button` too, and their rows 40 px. They were 40 px in rows of 48. Under a coarse pointer nothing changes: 44 px in 52.
- In a compact table the controls stay at 32 px; a default button there was about 38 px. Kiosk tables, tables at the
  `touch` density, tables without controls and the retry of a failed table do not change.
- To keep the earlier size set `--au-table-control-h: var(--au-control-h-row)` on `.au-table`, for every table or for one, never on a cell.
  A compact table's default buttons need the second rule of `keep` below as well.
- A `--au-control-h-row` set on a table, or around it, no longer reaches its row controls: set `--au-table-control-h` instead.
  Find: `grep -rnE "data-control-scope|CONTROL_ROW_SCOPE|--au-control-h-row" src`.
- On a laptop with a touch screen and a mouse a default button in a row is a 32 px target now, it was 40. Where fingers
  use such a table take `size="sm"`: it is as high and keeps a 44 px target.
- A popover or dialog drawn in place inside a marked cell (`portal={null}`) takes the small buttons too; the usual one does not.
- Check: a table with a button in every row, at 1440 px with a mouse.

```json aurora-entry
{
  "changes": [
    {
      "components": ["table"],
      "look": "changed",
      "was": "With a mouse a control in a table row was 40 px high and its row 48.",
      "now": "The control is 32 px high and the row 40, like a row without one. Under a finger nothing changes.",
      "keep": {
        "css": [
          ".au-table { --au-table-control-h: var(--au-control-h-row); }",
          ".au-table [data-control-scope=\"row\"] { --au-button-pad-block: 0.5rem; --au-button-pad-inline: 1rem; }"
        ]
      },
      "story": "components-data-display-table--row-controls",
      "design": ["lists"]
    },
    {
      "components": ["button"],
      "look": "same",
      "why": "The default size reads its padding from two hooks only a table row sets."
    }
  ]
}
```

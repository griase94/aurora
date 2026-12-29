# Under a finger, table rows that only read keep the height they have at a desk

- Under a coarse pointer every `Table` row was 44 px high, in every density. Now only a row that can be pressed is:
  one with a link, an action, an `onclick`, a selection or a control in a cell (52 px where the table's rows hold a
  marked control, as before). A row that only reads is 40 px, in a compact table 32, and so are loading, empty and
  total rows. The head is 44 px only where a column sorts or it holds a control. With a mouse nothing changes.
- The table sees a control by its element or role, and a press by `onclick` or `aria-selected` on the `Table.Row`. It
  does not see a click handled further out or on a `<tr>` of your own.
- Skeleton rows of a table whose rows are links are 4 px lower each than the rows that follow; a head marked with
  `data-control-scope="row"` still reserves the height of controls.
- `rowHover="always"` writes `data-hover="always"` on rows a press does nothing on; it was empty.
- `--au-table-read-h` on `.au-table`, for every table or for one, is the height of what only reads.
  `.au-table { --au-table-read-h: var(--au-table-press-height); }` brings the earlier height back.
- Find: `grep -rn "<Table.Root" src`, and `grep -rnE "data-hover|<tr[^>]* on" src`.
- Decide: move a click handled outside the row onto its `Table.Row`, or keep the height for that table.
- Check: a table of figures and one whose rows open something, on a phone.

```json aurora-entry
{
  "changes": [
    {
      "components": ["table"],
      "look": "changed",
      "was": "Under a finger every row and every head was at least 44 px high, in every density.",
      "now": "Rows and heads nobody can press keep their density's height, 40 px or 32 compact, the head 36 or 32; what can be pressed stays at 44.",
      "keep": {
        "css": ".au-table { --au-table-read-h: var(--au-table-press-height); }"
      },
      "story": "components-data-display-table--rows-to-read",
      "design": ["lists"]
    }
  ]
}
```

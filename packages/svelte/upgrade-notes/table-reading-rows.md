# Under a finger, a Table that only reads keeps the row height it has at a desk

- Under a coarse pointer every `Table` row was 44 px high, in every density. Now a table decides it for all its rows: with
  one link, action, `onclick`, selection or control in a row they all stay at 44 px (52 where the rows hold a marked
  control). In a table that only reads, rows are 40 px, compact 32, loading, empty and total rows too.
- The head goes by itself: 44 px where a column sorts or it holds a control, else 36, compact 32. At the `touch` density
  rows stay at 48 px, and so does a head that sorts; a head without a control is 44 instead of 48. With a mouse nothing changes.
- A table looks at the rows it starts with. One that starts without rows, in one of its bodies too, or comes from the server, keeps 44 px, so
  nothing moves when they arrive. New: `rowUse="read"` on `Table.Root` gives it the lower rows from the start,
  `rowUse="press"` holds the touch height. New token: `--au-row-read-h`, the row height of a density without a finger.
- The table sees the handlers of its own parts (`Table.Row`, `Table.Cell`, `Table.RowHeader`, `Table.Head`), controls and roles. It does
  not see a handler on markup of your own in a cell (`<span onclick>`, a raw `<tr>`), further out on the body, or a
  listener added in code: those rows, or that head, get lower.
- `rowHover="always"` writes `data-hover="always"` on rows a press does nothing on; it was empty.
- `--au-table-read-h` on `.au-table`, for every table or for one, is the height of what only reads.
- Find: `grep -rln "<Table.Root" src`, wrappers of your own next. In those files and the components in their cells:
  `grep -nE "state=|data-hover|use:|@attach|addEventListener|\bon(click|dblclick|pointer|mouse|touch|key)"`, which finds a handler
  on a line of its own too.
- Do: `rowUse="read"` on a table that loads, or comes from the server, and only reads: else it stays at 44 px, and the
  same table can be lower after a change of page than after a reload. `rowUse="press"` where the table does not see the press.
- Check: a table of figures and one whose rows open something, on a phone, also while they load.

```json aurora-entry
{
  "changes": [
    {
      "components": ["table"],
      "look": "changed",
      "was": "Under a finger every row and every head was at least 44 px high, in every density.",
      "now": "The rows of a table nothing can be pressed in, and a head without a control, keep their density's height: rows 40 px or 32 compact, the head 36, 32 compact or 44 at the touch density.",
      "keep": {
        "css": ".au-table { --au-table-read-h: var(--au-table-press-height); }"
      },
      "story": "components-data-display-table--rows-to-read",
      "design": ["lists"]
    },
    {
      "components": ["tokens"],
      "look": "same",
      "why": "The new token --au-row-read-h is read by the Table alone."
    }
  ]
}
```

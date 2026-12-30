# Table: `rowUse="read"` keeps a reading table's rows low under a finger, and a head without a control is lower

- Rows are as before until a table says otherwise: under a coarse pointer they are 44 px high, 52 where they hold a marked
  control, in every density but `touch` (48) and the kiosk's.
- New: `rowUse="read"` on `Table.Root`, for a table in which nothing can be pressed. Its rows are 40 px, compact 32, loading,
  empty and total rows too, from the first paint on. `rowUse="press"` is the default.
- One link, action, `onclick`, selection or control in the rows of a `read` table takes all its rows to 44 px. The table sees
  the handlers of its own parts (`Table.Row`, `Table.Cell`, `Table.RowHeader`, `Table.Head`), controls and roles. It does not
  see a handler on markup of your own in a cell (`<span onclick>`, a raw `<tr>`), further out on the body, or a listener
  added in code.
- The head goes by itself: a head in which no column sorts and that holds no control is 36 px under a finger instead of 44,
  compact 32, and 44 instead of 48 at the `touch` density. With a mouse nothing changes.
- New token: `--au-row-read-h`, the row height of a density without a finger. `--au-table-read-h` on `.au-table`, for every
  table or for one, is the height of what only reads: those rows and that head.
- `rowHover="always"` writes `data-hover="always"` on rows a press does nothing on; it was empty.
- Find: `grep -rln "<Table.Root" src`, wrappers of your own next. In all of those files, and in the components in their
  cells and heads, `grep -nE "use:|@attach|addEventListener|\bon(click|dblclick|pointer|mouse|touch|key)"` finds a handler
  the table cannot see, on a line of its own too. For `rowUse="read"`: the tables whose rows hold no link, action, `onclick`,
  selection or control. For the hover mark: `grep -rn "data-hover" src tests`.
- Do: `rowUse="read"` on the tables that only read, but not on one with a handler in its rows that it cannot see. A head with
  such a handler gets lower in every table: set `--au-table-read-h: var(--au-table-press-height)` on that table. The `keep`
  rule below holds `read` rows at 44 px too: take it out before you say `read`, or give those tables their own
  `--au-table-read-h`. `tr[data-hover=""]` no longer finds the rows of `rowHover="always"`; `tr[data-hover]` finds both.
- Check: a table of figures on a phone, also while it loads, and the head of a table without sorting.

```json aurora-entry
{
  "changes": [
    {
      "components": ["table"],
      "look": "changed",
      "was": "Under a finger every head was at least 44 px high, in every density.",
      "now": "A head without a control keeps its density's height: 36 px, 32 compact or 44 at the touch density. Rows change only where a table says rowUse=\"read\".",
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

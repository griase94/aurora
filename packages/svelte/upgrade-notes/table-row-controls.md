# Table rows with a control are 8 px taller than it

- A `Table` whose body cells carry `data-control-scope="row"` gives every body row the control's
  height and 4 px above and below it: 48 px instead of 40 at the default density, 52 instead of 44
  under a coarse pointer. The buttons of neighbouring rows touched before.
- A compact table keeps 40 px rows, where a default button stands 1 px clear; use `size="sm"`
  controls there for the same air.
- At the `touch` density rows with a control go from 48 to 52 px. A footer row follows the body
  rows' height.
- The old height: `--au-table-control-gap: 0rem` on the table, at the default density only. A
  compact table then gets 32 px rows, below its old 40.
- The scope counts on the cell, on its child, or one box deeper. A control that sits further down
  does not raise its row any more: put `data-control-scope="row"` on the cell.
- Find: `grep -rnE 'CONTROL_ROW_SCOPE|data-control-scope|size="row"' src --include="*.svelte"`
  (a `size="row"` button stamps the scope itself).
- Do: mark that column's `Table.Head` with `data-control-scope="row"`, so loading rows do not
  grow when the data arrives. Otherwise nothing. For a denser table set `density="compact"` on it, or put the actions in a menu.
- Check: a table with a button in every row, at 390 and at 1440.

```json aurora-entry
{
  "changes": [
    {
      "components": ["table"],
      "look": "changed",
      "was": "In a table with a button in every row, row and button had the same height, 40 px (44 under a finger), so the buttons of neighbouring rows touched.",
      "now": "Such rows are 48 px high (52 under a finger), with 4 px clear above and below each control. Tables without controls keep their rows.",
      "keep": {
        "css": ":root, [data-aurora-density] { --au-table-control-gap: 0rem; } @media not (pointer: coarse) { [data-aurora-density=\"compact\"] { --au-table-control-gap: 0.25rem; } }"
      },
      "story": "components-data-display-table--row-controls",
      "design": ["lists"]
    },
    {
      "components": ["table"],
      "look": "changed",
      "was": "A kiosk table's rows fell from 64 to 40 px once they held a control.",
      "now": "They keep their 64 px.",
      "keep": {
        "none": "defect",
        "why": "The kiosk density promises 64 px rows and lost them with the first button."
      },
      "design": ["lists"]
    }
  ]
}
```

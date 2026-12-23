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
- Find: `grep -rnE 'CONTROL_ROW_SCOPE|data-control-scope|size="row"' src --include="*.svelte"`
  (a `size="row"` button stamps the scope itself).
- Do: mark that column's `Table.Head` with `data-control-scope="row"`, so loading rows do not
  grow when the data arrives. Otherwise nothing. For a denser table set `density="compact"` on it, or put the actions in a menu.
- Check: a table with a button in every row, at 390 and at 1440.

# Table rows with a control are 8 px taller than it

- A `Table` whose body cells carry `data-control-scope="row"` gives every body row the control's
  height and 4 px above and below it: 48 px instead of 40 at the default density, 52 instead of 44
  under a coarse pointer. The buttons of neighbouring rows touched before.
- A compact table keeps 40 px rows, where a default button stands 1 px clear; use `size="sm"`
  controls there for the same air.
- The old height: `--au-table-control-gap: 0rem` on the table.
- Find: `grep -rnE "CONTROL_ROW_SCOPE|data-control-scope" src --include="*.svelte"`.
- Do: nothing. For a denser table set `density="compact"` on it, or put the actions in a menu.
- Check: a table with a button in every row, at 390 and at 1440.

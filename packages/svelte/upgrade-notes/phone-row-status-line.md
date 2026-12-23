# A list row on a phone has one more element, and a word for a standing

- `EntityRow` and the row `Skeleton` hold title, meta and trail in a new element,
  `entity-row-body`. Styles and tests that expect one of the three as a direct child of the grid
  drop the `>`. Find: `grep -rnE "> ?.data-slot=.entity-row-(title|meta|trail)" src tests`.
- In a `compact` phone row the trail has no box: a gap or padding in `trailingClass` applies from
  30rem only.
- Once one row of a list has `actions`, every compact row keeps that column free, so the amounts
  end on one edge. A long name in a row without a menu can take a line more for it.
- New: `trailingKind="standing"` for a row whose trailing part is how a record stands ("€120.00
  open") and no sum of its own. It takes the status's place and the name has its line alone.
  Find: `grep -rn "snippet trailing" src`. A row with a status and no amount does the same by
  itself where the status is a `StatusPill` or a `Badge`; for any other element set it.
- Keep status and amount together on their own line: `phoneLayout="regular"` on the row or the
  list, or `<AuroraRoot entityRowPhoneLayout="regular">`.
- Check by eye at 390 px: a list with long names, a status of three words and a kebab.

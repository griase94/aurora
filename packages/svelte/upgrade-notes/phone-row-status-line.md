# On a phone, a list row's status stands on the facts' line

- In a `compact` phone row (20 to 30rem) the amount stays beside the name; the status moves from
  under the amount to the end of the facts' line, or under the facts where it does not fit. A
  long status no longer wraps inside its pill, and a name no longer breaks inside a word that
  fits its row. Rows under 22rem with a leading mark and actions are `compact` too now, and once
  one row of a list has actions, all its amounts end on one edge.
- Rows from 30rem, rows under 20rem and `phoneLayout="regular"` do not change.
- Keep status and amount together on their own line: `phoneLayout="regular"` on the row or the
  list, or `<AuroraRoot entityRowPhoneLayout="regular">`. There is no value for the status under
  the amount: that arrangement is what broke names.
- New: `trailingKind="standing"` for a row whose trailing part is how a record stands ("€120.00
  open") and no sum of its own. It takes the status's place, the name has its line alone.
- An app's own row on the row grid needs one more element for `compact`: put its title, meta and
  trail into `<div data-slot="entity-row-body">`. Without it the row stays `regular` on a phone.
  Find: `grep -rnE "useEntityRowPhoneLayout|entity-row-grid" src`.
- EntityRow and the row `Skeleton` have that element now. Styles and tests that expect the title,
  the meta or the trail as a direct child of the grid drop the `>`. Find:
  `grep -rnE "> ?.data-slot=.entity-row-(title|meta|trail)" src tests`.
- Check by eye at 390 px: a list with long names, a status of three words and a kebab.

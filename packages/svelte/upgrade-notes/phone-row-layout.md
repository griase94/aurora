# List rows are shorter on a phone

- `EntityRow` (and a loading `EntityList`) stands status and amount at the end of the name's
  line in rows of 20 to 30rem, the amount over the status. They had a line of their own under
  the meta. A row under 20rem (a 320 px phone, large text) and every row from 30rem stay as
  they were.
- Keep the old layout: `<AuroraRoot entityRowPhoneLayout="regular">` for the app, or
  `phoneLayout="regular"` on an `EntityList` or an `EntityRow`.
- An app's own row on the same grid (it calls `registerRowFit`) keeps the old layout, so one
  app would show both. Find: `grep -rn "registerRowFit\|entity-row-grid" src`. Do: write
  `data-phone-layout="compact"` on the element with `data-slot="entity-row-grid"`. An app that
  sets `entityRowPhoneLayout` writes `useAurora().entityRowPhoneLayout ?? "compact"` instead.
- Pass the status and the amount as two elements in `trailing`, status first. Find:
  `grep -rn "snippet trailing" src`. A `min-w-*` on them does not apply in a compact row.
- Check by eye at 390 px: lists with long names, a long status, an avatar and a kebab in one
  row. Screenshots and tests that pin phone row heights change.

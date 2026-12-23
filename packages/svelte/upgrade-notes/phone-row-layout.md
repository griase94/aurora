# List rows are shorter on a phone

- `EntityRow` and the row `Skeleton` stand the amount beside the name and the status at the end
  of the facts' line in rows of 20 to 30rem; a status that does not fit there goes under the
  facts. Both had a line of their own under the meta. Rows under 20rem (a 320 px phone, large
  text) keep that line; where the two need two lines there, the amount is now the upper one.
- In the compact rows of a list, pills beside the names (`titleExtra`) go under the names once
  one of them does not fit its line.
- From 30rem nothing changes in left-to-right text. A right-to-left list can now take the
  one-line band from 48rem; its room was measured wrongly before.
- Keep the old layout: `<AuroraRoot entityRowPhoneLayout="regular">` for the app, or
  `phoneLayout="regular"` on an `EntityList` or an `EntityRow`.
- An app's own row on the same grid (it calls `registerRowFit`) keeps the old layout, so one
  app would show both. Find: `grep -rn "registerRowFit\|entity-row-grid" src`. Do: call
  `const phoneLayout = useEntityRowPhoneLayout()` (from `@aurora/svelte/entity-row`) and write
  `data-phone-layout={phoneLayout()}` on the element with `data-slot="entity-row-grid"`, and put
  its title, meta and trail into one `<div data-slot="entity-row-body">` in it. It then follows
  its list and the app; without that element it stays `regular`.
- Pass the status and the amount as two elements in `trailing`, status first; a wrapper around
  both keeps its own arrangement. Find: `grep -rn "snippet trailing" src`. A `min-w-*` on them
  does not apply in a compact row.
- Check by eye at 390 px: lists with long names, a status of more than two short words, an
  avatar and a kebab in one row. Screenshots and tests that pin phone row heights change.

```json aurora-entry
{
  "changes": [
    {
      "components": ["entity-row"],
      "look": "changed",
      "was": "On a phone, status and amount had a line of their own under the facts.",
      "now": "The amount stands beside the name, the status at the end of the facts' line or under it.",
      "keep": {
        "prop": {
          "component": "EntityRow",
          "name": "phoneLayout",
          "value": "regular"
        }
      },
      "story": "components-data-display-entityrow--phone-real-lengths",
      "design": ["lists"]
    },
    {
      "components": ["skeleton"],
      "look": "changed",
      "was": "A placeholder row on a phone had its amount on a line of its own.",
      "now": "It stands as the rows do, its amount beside the name.",
      "keep": {
        "manual": "Set entityRowPhoneLayout=\"regular\" on AuroraRoot; the placeholder rows follow it."
      },
      "story": "components-data-display-entitylist--states",
      "design": ["lists"]
    },
    {
      "components": ["styles"],
      "look": "same",
      "why": "The row's stylesheets hold the compact layout named above; rows from 30rem and the regular layout look as before."
    }
  ]
}
```

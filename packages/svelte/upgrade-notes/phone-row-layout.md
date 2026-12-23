# List rows are shorter on a phone

- `EntityRow` and the row `Skeleton` stand status and amount beside the name and the meta in
  rows of 20 to 30rem, the amount over the status. They had a line of their own under the meta.
  Rows under 20rem (a 320 px phone, large text) and rows under 22rem with both `leading` and
  `actions` keep that line; where the two need two lines there, the amount is now the upper one.
- In the compact rows of a list, pills beside the names (`titleExtra`) go under the names once
  one of them does not fit its line.
- From 30rem nothing changes in left-to-right text. A right-to-left list can now take the
  one-line band from 48rem; its room was measured wrongly before.
- Keep the old layout: `<AuroraRoot entityRowPhoneLayout="regular">` for the app, or
  `phoneLayout="regular"` on an `EntityList` or an `EntityRow`.
- An app's own row on the same grid (it calls `registerRowFit`) keeps the old layout, so one
  app would show both. Find: `grep -rn "registerRowFit\|entity-row-grid" src`. Do: call
  `const phoneLayout = useEntityRowPhoneLayout()` (from `@aurora/svelte/entity-row`) and write
  `data-phone-layout={phoneLayout()}` on the element with `data-slot="entity-row-grid"`. It then
  follows its list and the app.
- Pass the status and the amount as two elements in `trailing`, status first; a wrapper around
  both keeps its own arrangement. Find: `grep -rn "snippet trailing" src`. A `min-w-*` on them
  does not apply in a compact row.
- Check by eye at 390 px: lists with long names, a status of more than two short words, an
  avatar and a kebab in one row. Screenshots and tests that pin phone row heights change.

```json aurora-entry
{
  "changes": [
    {
      "components": ["entity-row", "skeleton", "styles"],
      "look": "changed",
      "was": "In a list row on a phone, status and amount had a line of their own under the meta.",
      "now": "They stand beside the name and the meta, the amount over the status, and the row is shorter.",
      "keep": {
        "prop": {
          "component": "AuroraRoot",
          "name": "entityRowPhoneLayout",
          "value": "regular"
        }
      },
      "design": ["layout", "lists"]
    },
    {
      "components": ["entity-row"],
      "look": "changed",
      "was": "A right-to-left list never took the one-line band from 48rem.",
      "now": "It takes it once its row has the room.",
      "keep": {
        "none": "defect",
        "why": "The room was measured wrongly there. In a left-to-right list nothing changes."
      },
      "design": ["layout"]
    },
    {
      "components": ["_shared", "aurora-root"],
      "look": "same",
      "why": "The root only carries the new setting to the rows."
    }
  ]
}
```

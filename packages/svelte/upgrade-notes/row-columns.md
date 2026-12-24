# The rows of one list share their columns

- From 30rem, once one row of a list has a chevron or a menu, its rows without one keep that
  column free: their amounts end where the others do, and they are as tall (56 px on a desk, not
  52). A list where no row has either keeps nothing free. It holds for an `EntityList`, a
  `data-row-fit-host`, a `data-ledger` box and months that share one parent.
- A list whose rows are led by a checkbox keeps the height of a row with a chevron, so entering
  selection mode does not shrink the list. A list without links or menus gets 4 px taller per row
  there.
- Decide: an app that made up for the missing column itself (an empty `actions` snippet, a margin
  on the trail of rows without a link) takes that out.
  Find: `grep -rnE "actions=|trailingClass=" src`.
- Check by eye at 768 and 1440 px: a list where some rows are links and some are not.
  Screenshots and tests that pin row heights or the place of an amount change.

```json aurora-entry
{
  "changes": [
    {
      "components": ["entity-row", "styles"],
      "look": "changed",
      "was": "From 30rem a list row without a chevron and a menu ended its amount 40 px further out than its neighbours and was 4 px less tall, and a list shrank by as much per row when its links went in selection mode.",
      "now": "Once one row of the list has a chevron or a menu, every row keeps that column free and is equally tall. Rows led by a checkbox keep the height too.",
      "keep": {
        "css": "[data-slot=\"entity-row\"] > [data-slot=\"entity-row-grid\"]::after { display: none; }"
      },
      "story": "components-data-display-entityrow--states",
      "design": ["lists", "layout"]
    }
  ]
}
```

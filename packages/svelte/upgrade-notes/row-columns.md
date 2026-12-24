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
- From 30rem status and amount are columns of the list, without a width from the app: the last
  part of `trailing` is the amount, the part before it the status, and each column is as wide as
  the list's widest. Amounts end on one edge, statuses start on one; before, a pill stood
  further in or out with the length of the amount beside it. A status without an amount stands
  under the other statuses and no longer at the row's edge. A part wider than a quarter of the
  row widens only its own row.
- Widths an app gave its pills and amounts (`min-w-*`, the classes of `list-status-track`,
  `data-row-col`) keep working. Do: take out `min-w-*` that was there only to line them up.
  Find: `grep -rn -A6 "snippet trailing" src | grep "min-w-"`.
- A list keeps its own trail where one of its rows has another direction in `trailingClass`
  (`flex-col`, `flex-row-reverse`), more than three parts, bare text, or a button or link among
  the last two parts.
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
    },
    {
      "components": ["entity-row", "styles"],
      "look": "changed",
      "was": "From 30rem a list row's status stood right before its own amount, so the statuses of a list shifted with the length of the amounts, and a status without an amount stood at the row's edge.",
      "now": "Status and amount are columns of the list, each as wide as its widest part: statuses start on one edge, amounts end on one.",
      "keep": {
        "css": [
          "[data-row-trail] [data-slot=\"entity-row-trail\"] { --row-trail-status: 0px; --row-trail-amount: 0px; }",
          "[data-row-trail=\"both\"] [data-slot=\"entity-row-trail\"] > :last-child:last-child { grid-column: -2; }",
          "[data-row-trail=\"both\"] [data-slot=\"entity-row-trail\"] > :nth-last-child(2):nth-last-child(2) { grid-column: -3; }",
          "[data-row-trail=\"both\"] [data-slot=\"entity-row-trail\"] > :nth-last-child(3):nth-last-child(3) { grid-column: -4; }"
        ]
      },
      "story": "components-data-display-list-query-queryrow--many",
      "design": ["lists", "layout", "status"]
    }
  ]
}
```

# The rows of one list share their columns

- From 30rem, once one row of a list has a chevron or a menu, its rows without one keep that
  column free: their amounts end where the others do, and they are as tall (56 px on a desk, not
  52). A list where no row has either keeps nothing free. It holds for an `EntityList`, a
  `data-row-fit-host`, a `data-ledger` box and months that share one parent.
- In selection mode, from 30rem, where the links and with them the chevrons go, a list that had them keeps
  the column and the height: no amount moves and no row shrinks. A list that is first shown in
  that mode (a checkbox leads its rows) keeps the height only, and one that never had links or
  menus gets 4 px taller per row there. An app that moves a sum above the list by the missing
  chevron in that mode leaves the sum where it is.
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
  `data-row-col`) keep working. Do: take out `min-w-*` that was there only to line them up
  inside one list. Lists that stand as one, an `EntityList` per month, share no columns by
  themselves: put a box with `data-row-fit-host` around them, or keep the widths.
  Find: `grep -rn -A6 "snippet trailing" src | grep "min-w-"`.
- A list near the limit can change its layout: from 48rem the list's widest status and widest amount
  now decide for every row whether name, facts and amount fit on one line. Where more than a third of
  the rows need a second line for it, the whole list stands stacked, the facts under the name, though
  it stood on one line before. A wider list, or a shorter longest status, brings the one line back.
- A list keeps its own trail where one of its rows has another direction in `trailingClass`
  (`flex-col`, `flex-row-reverse`) or display (`grid`, `block`), more than three parts, bare text, a pill
  wrapped inside the last part, or among the last two parts a button, a link, a form field or a
  part hidden at this width (a responsive twin).
- New, and nothing changes by itself: `facts="columns"` on an `EntityList` gives each fact of
  its rows (`meta`) a column too, from 48rem of row and without the dots. Mark a fact that some
  rows lack with `data-row-fact="<name>"` and a flag with `data-row-fact-end`.
  The columns stand in the order in which the page's first rows name them.
- On a phone, in a `compact` or a `status-first` row, a word too long for the room beside the amount is hyphenated
  and the amount stays on the name's first line; before, only a word of 22 letters was, and a
  shorter one sent the amount to a line of its own between the name and the facts. It takes the
  page's `lang` and the browser's dictionary for it. In a row under 22rem a word may be
  hyphenated from 13 letters, under 24rem from 16, above from 20, now and then also one that
  would have fitted on a line of its own. Do: set `lang` on `<html>` if it is missing.
- Check by eye at 768 and 1440 px: a list where some rows are links and some are not. At 390 px:
  a list with long names.
  Screenshots and tests that pin row heights or the place of an amount change.

```json aurora-entry
{
  "changes": [
    {
      "components": ["entity-row", "styles"],
      "look": "changed",
      "was": "From 30rem a list row without a chevron and a menu ended its amount 40 px further out than its neighbours and was 4 px less tall, and a list shrank by as much per row when its links went in selection mode.",
      "now": "Once one row of the list has a chevron or a menu, every row keeps that column free and is equally tall. In selection mode the list keeps both.",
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
          "[data-row-trail][data-row-trail] { --_row-trail-cols: auto; --_row-trail-before: auto; --_row-trail-last: end; --_row-trail-pill: -2; --_row-trail-pill-2: -3; --_row-trail-pill-3: -4; }"
        ]
      },
      "story": "components-data-display-list-query-queryrow--many",
      "design": ["lists", "layout", "status"]
    },
    {
      "components": ["entity-row", "styles"],
      "look": "changed",
      "was": "In a compact or status-first row on a phone a word of up to 21 letters that did not fit beside the amount stayed whole, and the amount dropped to a line of its own between the name and the facts.",
      "now": "Such a word is hyphenated where the browser can, and the amount stays beside the name on the first line.",
      "keep": {
        "manual": "No setting keeps such a word whole. `phoneLayout=\"regular\"` on an EntityRow or an EntityList gives the name its line alone, with the amount on a line under the facts."
      },
      "story": "components-data-display-entityrow--phone-real-lengths",
      "design": ["lists", "type"]
    }
  ]
}
```

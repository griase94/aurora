# A list row on a phone has its status on the facts' line

- In a `compact` row of 20 to 30rem the amount stands beside the name, the facts start the second
  line and the status ends it. A status that does not fit there takes a line of its own under the
  facts and never wraps inside its pill. Before, amount and status stood in one narrow column
  beside name and facts, the amount over the status. Rows under 22rem with `leading` and `actions`
  are compact now too; rows under 20rem and rows from 30rem keep their layout.
- Once one row of a list has `actions`, every compact row keeps that column free, so the amounts
  end on one edge. A long name in a row without a menu can take a line more for it. A list
  without menus keeps nothing free.
- No setting brings the narrow column back. `phoneLayout="regular"` on an `EntityRow` or an
  `EntityList`, or `<AuroraRoot entityRowPhoneLayout="regular">`, gives the tall row: status and
  amount together on a line under the facts. An app that has set it sees no change.
- `EntityRow` and the row `Skeleton` hold title, meta and trail in a new element,
  `entity-row-body`. Styles and tests that expect one of the three as a direct child of the grid
  drop the `>`. Find: `grep -rnE "> ?.data-slot=.entity-row-(title|meta|trail)" src tests`.
- An app's own row that writes `data-phone-layout` needs that element too: without it the row
  has the `regular` layout beside compact ones. Find: `grep -rn "data-phone-layout" src`. Do: put
  its title, meta and trail, in this order, into one `<div data-slot="entity-row-body">`.
- In a compact row the trail has no box: a gap or padding in `trailingClass` applies from 30rem
  only.
- New: `trailingKind="standing"` for a row whose trailing part is how a record stands ("€120.00
  open") and no sum of its own. It takes the status's place and the name has its line alone.
  Find: `grep -rn "snippet trailing" src`. A row with a status and no amount does the same by
  itself where the status is a `StatusPill` or a `Badge`; for any other element set it.
- Check by eye at 390 px: a list with long names, a status of three words and a kebab.
  Screenshots and tests that pin phone row heights change.

```json aurora-entry
{
  "changes": [
    {
      "components": ["entity-row", "styles"],
      "look": "changed",
      "was": "In a compact list row on a phone, amount and status stood in one narrow column beside the name and the facts, the amount over the status, and a long status wrapped inside its pill.",
      "now": "The amount stands beside the name on the first line; on the second the facts stand left and the status right. A status that does not fit there takes a line of its own and never wraps inside its pill.",
      "keep": {
        "manual": "No setting brings the narrow column back. `phoneLayout=\"regular\"` on an EntityRow or an EntityList, or `entityRowPhoneLayout=\"regular\"` on AuroraRoot, gives the tall row instead, with status and amount together on a line under the facts.",
        "settledBy": "phone-row-layout.1",
        "settledUnless": "\\b(entityRowP|p)honeLayout[\"']?\\s*[=:](?!\\s*\\{?\\s*([\"']regular[\"'](?!\\s*[=!?&|])|useEntityRowPhoneLayout\\b))|[{,]\\s*(entityRowP|p)honeLayout\\s*[,}]"
      },
      "story": "components-data-display-entityrow--phone-real-lengths",
      "design": ["lists", "layout"]
    },
    {
      "components": ["entity-row", "styles"],
      "look": "changed",
      "was": "In a compact list where only some rows had a menu, the amounts of the others ended further out, at the row's own edge.",
      "now": "Once one row has a menu, every row keeps its column free and the amounts end on one edge. A list without menus keeps nothing free.",
      "keep": {
        "manual": "No setting frees the column in a compact list. In the tall row of `phoneLayout=\"regular\"` each row still keeps it for itself."
      },
      "story": "components-data-display-entityrow--phone-no-menus",
      "design": ["lists", "layout"]
    },
    {
      "components": ["entity-row"],
      "look": "changed",
      "was": "The title, the meta line and the trailing part of a row were direct children of its grid, so a style of the app could reach them with `>`.",
      "now": "They stand in a new element, `entity-row-body`, and such a style no longer matches: what it did to the row is gone.",
      "keep": {
        "manual": "In the app's own style drop the `>` before `[data-slot=\"entity-row-title\"]`, `entity-row-meta` or `entity-row-trail`; a `+` or `~` from the leading part to one of them has to be written anew. In an app's own row that writes `data-phone-layout`, put title, meta and trail, in this order, into one `<div data-slot=\"entity-row-body\">`.",
        "find": "(?<!=)[>+~][^{};<>]{0,200}entity-row-(title|meta|trail)\\b|entity-row-grid[\"'\\\\]*\\](?:[^{};<>\"'`[]|\\[[^\\]]{0,100}\\]){0,200}(\\{[^{}<>]{0,200})?[\\s_]*>|\\*:data-\\[slot=[^\\]]{0,100}entity-row-(title|meta|trail)\\b|\\bdata-phone-layout\\b"
      },
      "design": ["lists"]
    },
    {
      "components": ["skeleton"],
      "look": "same",
      "why": "A placeholder row has no status and no menu: its amount stood beside the name before and does now. Only its markup has the new element."
    }
  ]
}
```

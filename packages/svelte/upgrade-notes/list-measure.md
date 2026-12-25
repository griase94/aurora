# Lists and figure strips stop at 105rem outside a page frame, in the middle

- ListHead, EntityList and StatCardStrip no longer grow with the window. Outside a page frame each stops at the wide page's width (`--au-page-width-wide`, 105rem) and stands in the middle of its room. Inside a PageShell, or an app's own frame that carries `data-page-shell`, nothing changes, and parts inside a ListHead fill it.
- Kept as values, on `:root`, on a frame or on one part: `--au-list-max-width: 75rem` stops them at the list page's width, `none` leaves the width to the page, and `--au-list-center: 0` keeps them to the start edge.
- Only these three are capped. A page header or a table beside them still fills its box, so its edges part from the list's: put it in a PageShell or in ListHead's children. What stands inside a ListHead stops with it, a wide table too: give that ListHead `--au-list-max-width: none` where the table needs the room.
- Find: `grep -rnE "<(ListHead|EntityList|StatCardStrip)" src` for the lists, and `grep -rn -e "data-page-shell" -e "--page-max" -e "--page-pad" src` for a page frame of the app's own.
- Decide/Do: a frame without `data-page-shell` that is wider than 105rem sets `--au-list-max-width: none`, or a length of its own. A narrower frame needs nothing, and neither does a part with a `max-w-*` class of its own: it stays where it was. A part you narrow in any other way (`w-*`, `basis-*`, a style sheet of your own), a part beside anything else in a flex row wider than 105rem, a part in a column with `items-center`, and one that shrinks to its content (`items-start`, `self-start`, `justify-items-*`) would be pushed towards the end: set `--au-list-center: 0` on it (`class="[--au-list-center:0]"`). A part that fills its grid cell needs nothing.
- Check: a list page with figures at 1920 px and wider. The title line, the figures and the rows share both edges.

```json aurora-entry
{
  "changes": [
    {
      "components": ["_shared", "entity-row", "list-toolbar", "stat-card"],
      "look": "changed",
      "was": "Outside a page frame a list head, a list and a strip of figures grew with the window: at 3440 px a name and its amount stood more than 3000 px apart.",
      "now": "Outside a page frame they stop at 1680 px and stand in the middle. Inside a PageShell and in a window up to about 1700 px nothing changes.",
      "keep": {
        "css": ":root { --au-list-max-width: none; }"
      },
      "story": "components-data-display-listhead--wide-window",
      "design": ["lists", "layout"]
    }
  ]
}
```

# Lists and figure strips stop at 75rem outside a page frame

- ListHead, EntityList and StatCardStrip no longer grow with the window. Outside a page frame each stops at the list page's width (`--au-page-width-list`, 75rem) and stands at the start edge; a ListHead that docks its rail stops at `--au-page-width-wide` (105rem). Inside a PageShell, or an app's own frame that carries `data-page-shell`, nothing changes, and parts inside a ListHead fill it.
- Only these three are capped. A page header or a table beside them still fills its box, so its edges part from the list's: put it in a PageShell or in ListHead's children. A Table with its own `--au-table-max-width` centres.
- Find: `grep -rnE "<(ListHead|EntityList|StatCardStrip)" src` for the lists, and `grep -rn -e "data-page-shell" -e "--page-max" -e "--page-pad" src` for a page frame of the app's own.
- Decide/Do: a frame without `data-page-shell` that is wider than your list width sets `--au-list-max-width: none`, or a length of its own. A frame no wider than your list width needs nothing. For a single list, set it in the part's `class` or on the box around it. One value on `:root` replaces both defaults, 75rem and 105rem; to change them separately set `--au-page-width-list` and `--au-page-width-wide`, which PageShell reads too.
- `--au-list-center: 1`, on `:root` or on one part, stands the capped parts in the middle instead of at the start edge.
- Check: a list page with figures at 1920 px and wider. The title line, the figures and the rows share both edges.

```json aurora-entry
{
  "changes": [
    {
      "components": ["_shared", "entity-row", "list-toolbar", "stat-card"],
      "look": "changed",
      "was": "Outside a page frame a list head, a list and a strip of figures grew with the window: at 3440 px a name and its amount stood more than 3000 px apart.",
      "now": "Outside a page frame they stop at 1200 px, at the start edge; a list head with a docked rail stops at 1680 px. Inside a PageShell and below about 1250 px of window nothing changes.",
      "keep": {
        "css": ":root { --au-list-max-width: none; }"
      },
      "story": "components-data-display-listhead--wide-window",
      "design": ["lists", "layout"]
    }
  ]
}
```

# Lists and figure strips stop at 75rem outside a page column

- ListHead, EntityList and StatCardStrip no longer grow with the window. Outside a PageShell each stops at the list page's width (`--au-page-width-list`, 75rem) and stands at the start edge; a ListHead that docks its rail stops at `--au-page-width-wide` (105rem). Inside a PageShell nothing changes, and parts inside a ListHead fill it.
- Find: `grep -rnE "<(ListHead|EntityList|StatCardStrip)" src` for the lists, and `grep -rn "data-page-shell" src` for a page frame of the app's own.
- Decide/Do: an app with its own frame wider than 75rem sets `--au-list-max-width: none` on that frame, or a length of its own. One value for the whole app goes on `:root`. For a single list, set it in the part's `class` or on the box around it. A frame of 75rem or less needs nothing.
- Check: a list page with figures at 1920 px and wider. The title line, the figures and the rows share both edges.

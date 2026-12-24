# The app frame takes an app's real navigation

- `BottomNav`: a word that needs more than an equal cell takes the room from the shorter ones on its
  side, instead of being cut. Where every word fits nothing changes. `cells="equal"` (`bottomCells`
  on `AppShell`) keeps equal cells.
- `BottomNav`: `actionContent="label"` draws the centre action as a pill with icon and word, for an area
  with two places.
- `SideNav`: `railBadge="count"` (on `AppShell` too) writes an item's count on the rail's icon, as the
  bottom bar does. The default stays the dot.
- `SideNav`: a label that fits its row stands on one line. It took two where only its bolder, current
  form was too wide. A word that has to break in the sidebar or the drawer takes a hyphen, by the
  page's language.
- `SideNav`: a label in the rail shows every line it needs, and its item grows; the third line was cut.
- A soft hyphen (`\u00AD`) in `NavItem.label` says where the word breaks, and is left out of its name.
- `AppShell`: `scope`, one quiet control at the start of the top bar (a year, a client);
  `titleInBar="phone"`; `openGroups` and `onOpenGroupsChange`; `navItem`; `mainId` and `mainRef`.
- Find: `grep -rnE "layout=\"rail\"|sidebarCollapsed|side-nav-badge|app-shell-main" src`.
- Do: replace a query for `[data-slot="app-shell-main"]` by `mainRef` or your own `mainId`; drop code
  that reaches into the shell for its groups.
- Check: the bottom bar at 320 px with your longest word.

```json aurora-entry
{
  "changes": [
    {
      "components": ["bottom-nav", "app-shell"],
      "look": "changed",
      "was": "Every cell of the bottom bar was equally wide, and a long word was cut.",
      "now": "A cell takes the room its word needs from the shorter words on its side.",
      "keep": {
        "prop": {
          "component": "AppShell",
          "name": "bottomCells",
          "value": "equal"
        }
      },
      "design": ["navigation"]
    },
    {
      "components": ["side-nav", "app-shell"],
      "look": "changed",
      "was": "A sidebar label took a second line where only its bolder, current form was too wide, and a long word broke without a hyphen.",
      "now": "A label that fits its row stands on one line and ends 8 px before the edge; a word that has to break takes a hyphen; a rail label shows its third line.",
      "keep": {
        "none": "defect",
        "why": "Two lines for a word that fits in one, and a break without a hyphen, were faults."
      },
      "design": ["navigation"]
    },
    {
      "components": ["_shared"],
      "look": "same",
      "why": "A helper that leaves soft hyphens out of a label's name; it draws nothing."
    }
  ]
}
```

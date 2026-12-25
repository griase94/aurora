# The app frame takes an app's real navigation

Offered, nothing changes without them:

- `BottomNav`: `cells="fit"` (`bottomCells` on `AppShell`): a word that needs more than an equal cell
  takes the room from the shorter ones on its side, instead of being cut.
- `BottomNav`: `actionContent="label"` draws the centre action as a pill with icon and word, for an area
  with two places.
- `SideNav`: `railBadge="count"` (on `AppShell` too) writes an item's count on the rail's icon, as the
  bottom bar does.
- `SideNav`: `labelRoom="fit"` (`navLabelRoom` on `AppShell`): a label that fits its row stands on one
  line. It takes two today where only its bolder, current form is too wide.
- A soft hyphen (`\u00AD`) in `NavItem.label` says where the word breaks, and is left out of its name.
- `AppShell`: `scope`, one quiet control at the start of the top bar (a year, a client);
  `titleInBar="phone"`; `openGroups` and `onOpenGroupsChange`; `navItem`; `mainId` and `mainRef`.

Changed:

- `SideNav`: a label in the rail shows every line it needs, and its item grows; the third line was cut.
- Markup: the cells of `BottomNav` stand in a `bottom-nav-cells` box per side of the action, no longer
  right in the row; the brand in the shell's top bar stands in an `app-shell-brand` box inside the home link.
- Find: `grep -rnE "app-shell-main|bottom-nav-row|app-shell-home" src`.
- Do: give a selector of your own with `>` between those slots the new box; replace a query for `[data-slot="app-shell-main"]` by `mainRef` or your own `mainId`; drop code
  that reaches into the shell for its groups.
- Check: the rail with your longest label.

```json aurora-entry
{
  "changes": [
    {
      "components": ["side-nav", "app-shell"],
      "look": "changed",
      "was": "In the rail a label was cut after its second line, and nothing on the screen gave the rest.",
      "now": "It shows every line it needs, and its item grows with it.",
      "keep": {
        "none": "defect",
        "why": "The page promises that labels wrap and are never cut."
      },
      "design": ["navigation"]
    },
    {
      "components": ["bottom-nav"],
      "look": "same",
      "why": "Fitted cells and the action with its word are offered values; the defaults draw the bar as before."
    },
    {
      "components": ["_shared"],
      "look": "same",
      "why": "A helper that leaves soft hyphens out of a label's name; it draws nothing."
    }
  ]
}
```

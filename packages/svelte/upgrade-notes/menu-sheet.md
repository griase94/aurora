# A menu that is a sheet under a finger

- `DropdownMenu.Content` and `RowActionsMenu` take `presentation`: `anchored` (default, as before),
  `sheet`, or `auto`, a bottom sheet under a finger on a small screen and a menu beside its trigger
  everywhere else. Roles, keys, checkbox and radio rows are the same in both.
- The sheet wears the menu's name as its title: the Content's `aria-label`, else the trigger's name.
  A menu beside its trigger carries that name too, where it had none before.
- Find: `grep -rnE "DropdownMenu.Content|RowActionsMenu" src`, and a menu that is written twice, once
  as a DropdownMenu and once as a BottomSheet for the phone.
- Decide: `presentation="auto"` for a menu of more than six rows, or with second lines. Up to six
  short rows are closer to the thumb beside their trigger.
- Do: replace the pair of a DropdownMenu and a BottomSheet by one menu with `presentation="auto"`.
  A width class on the Content holds beside the trigger only.
- Check: the trigger's name. It is the sheet's title now: "Actions for Anna Huber", not "More".
- Check: a test that reads a menu without a name.
- `onOpenChangeComplete` of the DropdownMenu now says `true` once the menu stands, in both forms;
  before, only `false` came. A handler that takes every call for a closing reads its argument.
- Focus goes into a DropdownMenu once per opening. Before, it went back to the trigger and in again a
  frame later, and each time a prop of the open Content changed.

```json aurora-entry
{
  "changes": [
    {
      "components": ["dropdown-menu", "entity-row"],
      "look": "same",
      "why": "The new form is opt-in (`presentation`). The sizes of an icon and of the gap in a row have a name now and the same values as before beside a trigger."
    },
    {
      "components": ["popover"],
      "look": "same",
      "why": "A comment only: the menu's sheet uses the same helper that returns focus to the trigger."
    },
    {
      "components": ["overlay"],
      "look": "same",
      "why": "The guard against the opening press knows a menu's rows as well: a finger's tap on a row of a menu in a sheet counts for that row. Nothing is drawn differently."
    }
  ]
}
```

# Enter on a menu row that opens a dialog closes the menu

- A `Dialog.Trigger` around a `DropdownMenu.Item` opened its dialog by Enter or Space and left the menu open beside it; a `Dialog.Close` around a row did the same as it closed one. The key does what a press does now: the menu closes. `Sheet.Trigger` and `Sheet.Close` likewise. So an `onSelect` of the row and an `onclick` of the Trigger or Close run for the key, too; before, only for a press.
- When a dialog closes whose Trigger was a menu's row, and the row has left with its menu, focus goes back to the menu's button. Before, it went to `main`. A `returnFocus` of the dialog is asked first, as before; where the menu stays open, focus goes back to the row. For a dialog that a row opens from its `onSelect` nothing changes: focus goes back to the menu's button.
- Where several Triggers open one dialog, focus goes back to the one that was pressed. Before, to the one that was rendered last.
- Such a row that is off and says why (`disabled` with a `description`) opened or closed its dialog all the same. It does nothing now.
- Find: `grep -rnE "(Dialog|Sheet)\\.?(Trigger|Close)" src`. Among them look for the ones around a row of a menu (`DropdownMenu.Item`, `DropdownMenuItem`), and for a dialog with more than one Trigger. `grep -rn "returnFocus" src` for the dialogs that a menu opens. In your tests: one that expects focus on `main` after such a dialog, or the menu still open beside it.
- Do: take out what closed the menu by hand after such a key, and a `returnFocus` that only named the menu's button.
- Check: such a row by keyboard, once with Enter and once with Escape out of the dialog; one that is off, too.

```json aurora-entry
{
  "changes": [
    {
      "components": ["dialog", "sheet", "dropdown-menu", "overlay"],
      "look": "same",
      "why": "Only what a key or a press does on a menu's row, and where focus goes afterwards."
    }
  ]
}
```

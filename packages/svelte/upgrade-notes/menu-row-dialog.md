# Enter on a menu row that opens a dialog closes the menu

- A `Dialog.Trigger` around a `DropdownMenu.Item` opened its dialog by Enter or Space and left the menu open beside it; a `Dialog.Close` around a row did the same as it closed one. The key does what a press does now: the menu closes. `Sheet.Trigger` and `Sheet.Close` likewise.
- When such a dialog closes, focus goes back to the menu's button. Before, it went to `main`, because the row had left with its menu.
- Find: `grep -rnE "(Dialog|Sheet)\\.(Trigger|Close)" src`, and there the ones around a `DropdownMenu.Item`.
- Do: take out an `onSelect` that closed the menu by hand, and a `returnFocus` that named the menu's button.
- Check: such a row by keyboard, once with Enter and once with Escape out of the dialog.

```json aurora-entry
{
  "changes": [
    {
      "components": ["dialog", "sheet"],
      "look": "same",
      "why": "Only what a key does on a menu's row, and where focus goes afterwards."
    }
  ]
}
```

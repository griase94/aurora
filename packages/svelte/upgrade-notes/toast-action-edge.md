# A tap on the edge of a toast's action is the action's

- Under a finger the close button of a toast hears 44px. That target lay over the last two or three pixels of the action beside it, so a tap on the edge of "Undo" closed the toast and lost the undo. It lies towards the toast's edge now. Nothing is drawn differently.
- After a dialog, sheet or popover has closed by Enter, a second Enter within half a second presses nothing. The half second counts from the close, also after a save that takes longer.
- Find: nothing to look for, unless a test closes such a surface with Enter and opens it again with Enter at once: let it wait half a second.
- Check: a toast with an action, on a phone.

```json aurora-entry
{
  "changes": [
    {
      "components": ["toast", "overlay", "popover"],
      "look": "same",
      "why": "Only where a finger meets the invisible target of the close button, and which key presses count after a surface has closed."
    }
  ]
}
```

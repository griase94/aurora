# The key that closes a dialog no longer presses the button behind it

- Enter twice in a field of a Dialog, Sheet or Popover saved with the first press; the second landed on the button that had the focus back and opened a new, empty dialog. It does nothing now, and neither does a held Enter or Space. The same key half a second later works as ever.
- The screen check `dialog-unsaved` also names a `ConfirmDialog` with a typed field in it (the reason of a deletion), and such a dialog no longer counts as the question that guards another form.
- Find: every `ConfirmDialog` with a field in `content`; `aurora-skills check-screen` lists them.
- Decide: keep the text in the page's state, one per record, and empty it only when the act has worked. Then waive the finding with that reason.
- A test that closes with Enter and opens again with Enter at once has to wait half a second between the two, or open with a click.
- Check: type a reason, press Esc, open the dialog again: the reason is there.

```json aurora-entry
{
  "changes": [
    {
      "components": ["overlay", "popover", "bottom-sheet"],
      "look": "same",
      "why": "Only which key presses count after a surface has closed, and how BottomSheet reads its deprecated isOpen; nothing is drawn differently."
    }
  ]
}
```

# The key that closes a dialog no longer presses the button behind it

- Enter twice in a field of a Dialog, Sheet or Popover saved with the first press; the second landed on the button that had the focus back and opened a new, empty dialog. It does nothing now, and neither does a held Enter or Space. The same key after half a second works as ever.
- The screen check `dialog-unsaved` also names a `ConfirmDialog` with a typed field in it (the reason of a deletion), and such a dialog no longer counts as the question that guards another form.
- Find: every `ConfirmDialog` with a field in `content`; `aurora-skills check-screen` lists them.
- Decide: keep the text in the page's state, one per record, and empty it only when the act has worked. Then waive the finding with that reason.
- Check: type a reason, press Esc, open the dialog again: the reason is there.

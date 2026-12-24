# The screens skill shows a dialog that asks before typed input is lost

- The dialogs reference of `aurora-building-screens` now carries the whole pattern as code: every way of closing (Esc, the close button, a press outside, Cancel, Back) asks once something was typed, a half-typed date counts, and the focus goes back where it was. It runs in this repository on SvelteKit 2 and 3 and on a touch phone.
- Find: every dialog with a field in it.
- Decide: a dialog that holds typed input takes the pattern. Elsewhere `historyEntry` stays right.
- Check: type something, then close each way; on a phone also open the calendar in the dialog.

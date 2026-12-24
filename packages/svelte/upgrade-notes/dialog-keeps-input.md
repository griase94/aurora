# The screens skill shows a dialog that asks before typed input is lost

- The dialogs reference of `aurora-building-screens` now carries the whole pattern as code: every way of closing (Esc, the close button, a press outside, Cancel, Back) asks once something was typed, a half-typed date counts, and the focus goes back where it was. It runs in this repository on SvelteKit 2 and 3 and on a touch phone. The reference also names two cases in which a dialog leaves `historyEntry` out for now: an app on SvelteKit 3, where the next Back after closing does nothing, and a `DateField` inside, whose calendar closes the dialog on a touch phone.
- `gap file` ends with a line `Filed: <url>`.
- Find: `grep -rn "historyEntry" src`, and every dialog with a field in it.
- Decide: a dialog on SvelteKit 3 or with a `DateField` inside takes the pattern instead of `historyEntry`. Elsewhere `historyEntry` stays right.
- Check: type something, then close each way; on a phone also open the calendar in the dialog.

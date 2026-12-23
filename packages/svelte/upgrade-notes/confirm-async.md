# ConfirmDialog waits for a promise

- An `onConfirm` that returns a promise keeps the dialog open until it settles; it used to close
  at once. It closes on success, and shows the reason when the promise resolves to `{ error }`.
- Find: `grep -rn "onConfirm" src`, and look at what each returns (`onConfirm={remove}` returns
  `remove`'s promise too).
- Decide: to keep closing at once, do not return the promise: `onConfirm={() => void run()}`.
  A confirm with `closeOnConfirm={false}` and a flag of its own can drop both when its act is a
  promise. For a form post, pass `error`, so a refusal shows in the dialog.
- Give the request behind such a promise a time limit (`AbortSignal.timeout(20_000)`): a promise
  that never settles leaves the dialog pending.
- `onConfirm` runs before `open` turns `false`, no longer after it. An act that sets
  `open = true` to stay open passes `closeOnConfirm={false}` instead. An act that throws keeps
  the dialog open with a reason.
- `loading` still works; rename it to `pending`: the same `onConfirm` search finds the dialogs,
  and no codemod renames it. A message pack that defines the whole `confirm` family needs
  `failed`.
- Check: refuse one confirmed act on the server and see the reason in the dialog.

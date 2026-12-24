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
- `loading` still works; rename it to `pending`. A message pack that defines the whole `confirm`
  family needs `failed`.
- Check: refuse one confirmed act on the server and see the reason in the dialog.

```json aurora-entry
{
  "changes": [
    {
      "components": ["ConfirmDialog"],
      "look": "changed",
      "was": "The X stood 20px from the top, from 40rem screen width on 24px.",
      "now": "It stands as far from the top as the dialog's own padding.",
      "keep": {
        "css": [
          "[data-slot=\"dialog-content\"][data-confirm-variant] [data-overlay-close] { --dialog-pad: 1.25rem; }",
          "@media (min-width: 40rem) { [data-slot=\"dialog-content\"][data-confirm-variant] [data-overlay-close] { --dialog-pad: 1.5rem; } }"
        ]
      },
      "design": ["overlays"]
    },
    {
      "components": ["ConfirmDialog"],
      "look": "changed",
      "was": "The dialog closed at once, also when its act returned a promise.",
      "now": "It stays open with a spinner until the promise settles, and shows the reason when it fails.",
      "keep": {
        "manual": "Where the dialog should close at once, do not return the promise: onConfirm={() => void run()}.",
        "find": "\\bonConfirm\\b"
      },
      "design": ["overlays", "status"]
    }
  ],
  "regenerate": ["message-pack"],
  "do": [
    {
      "find": "\\bonConfirm\\b",
      "what": "What it returns now matters: a promise keeps the dialog open until it settles. To close at once, return nothing."
    }
  ]
}
```

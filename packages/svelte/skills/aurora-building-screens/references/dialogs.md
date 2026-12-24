# Dialogs and sheets

## Which part

| Need                                                       | Part                                                                                                                   |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Ask yes or no before a consequential action                | `ConfirmDialog` (`@aurora/svelte/confirm-dialog`): `consequence`, `severity`, `requireTyped` for the irreversible ones |
| Confirm a small destructive action in place (delete a row) | `InlineConfirm` (`@aurora/svelte/inline-confirm`)                                                                      |
| A task with its own fields (edit, create)                  | `Dialog` (`@aurora/svelte/dialog`): `Root`, `Content`, `Header`, `Title`, `Body`, `Footer`                             |
| Content beside the page (details, filters)                 | `Sheet` (`@aurora/svelte/sheet`)                                                                                       |
| A phone menu or picker from the bottom, tied to history    | `BottomSheet` (`@aurora/svelte/bottom-sheet`)                                                                          |

## Rules

1. **Typed input is never lost to a drag.** On narrow screens every dialog docks at the
   bottom and, by default, closes when dragged down (`dragToDismiss`). A dialog that holds
   typed input sets `dragToDismiss={false}` on `Dialog.Content`, or `"resist"` where every
   surface from the bottom edge should show its grabber: a pull then gives way and springs
   back. Never draw a grabber yourself. Define it once
   (`const NO_DRAG_DISMISS = { dragToDismiss: false }` spread on those dialogs) so a later
   library default removes it in one place. A confirmation needs nothing: `ConfirmDialog`
   and every alert dialog (rule 3) are never dragged away.
2. **`pending` while a request runs.** `Dialog.Content`'s `pending` refuses Esc, the scrim,
   drag, Back and the close button and shows why; it is not `dismissible={false}`.
   `dismissible={false}` is for a dialog that must be answered. `ConfirmDialog` does
   it by itself when `onConfirm` returns a promise, and shows the reason when that resolves to
   `{ error }`; `pending` and `error` set the same from outside, for a form post.
3. **Destructive confirms are alert dialogs** (`Dialog.Root alert`): no outside press, no drag,
   initial focus on cancel. With a field in it, `requireTyped` or one in `content`,
   it is on the field: filling it in is the next step.
4. **Unsaved input asks before it is thrown away.** `onOpenChange(false)` on a dialog with
   changed fields first asks (a `ConfirmDialog` or the app's discard guard), for every way of
   closing: Esc, scrim, Back, drag, the close button.
5. **Open state is `bind:open` / `onOpenChange`.** A dialog or sheet that must close on Back
   in every browser owns a history entry: `historyEntry="<key>"` on `Dialog.Content`,
   `Sheet.Content` or `BottomSheet`, which needs `AuroraRoot`'s `router`. `BottomSheet`'s
   `isOpen` is the older form of this and deprecated.
6. **One primary action** in the footer, on the end side; cancel beside it.

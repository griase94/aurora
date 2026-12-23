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
   typed input, or that asks for a confirmation, sets `dragToDismiss={false}` on
   `Dialog.Content`. Define it once (`const NO_DRAG_DISMISS = { dragToDismiss: false }` spread
   on those dialogs) so a later library default removes it in one place.
2. **`pending` while a request runs.** `Dialog.Content`'s `pending` refuses Esc, the scrim,
   drag, Back and the close button and shows why; it is not `dismissible={false}`.
   `dismissible={false}` is for a dialog that must be answered. `ConfirmDialog` does
   it by itself when `onConfirm` returns a promise, and shows the reason when that resolves to
   `{ error }`; `pending` and `error` set the same from outside, for a form post.
3. **Destructive confirms are alert dialogs** (`Dialog.Root alert`): no outside press, no drag,
   initial focus on cancel. With `requireTyped` it is on the field: nothing can be confirmed
   before the word matches, so typing is as safe as cancel and is the next step.
4. **Unsaved input asks before it is thrown away.** `onOpenChange(false)` on a dialog with
   changed fields first asks (a `ConfirmDialog` or the app's discard guard), for every way of
   closing: Esc, scrim, Back, drag, the close button.
5. **Open state is `bind:open` / `onOpenChange`.** In SvelteKit a sheet that should close on
   Back is tied to `page.state` (`BottomSheet`'s `isOpen`) and needs `AuroraRoot`'s `router`.
6. **One primary action** in the footer, on the end side; cancel beside it.

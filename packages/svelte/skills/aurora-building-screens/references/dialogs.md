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
4. **Unsaved input asks before it is thrown away**, for every way of closing: Esc, scrim, Back,
   the close button, and your own Cancel, which sets `open` itself. Copy the example below: the
   setter of `open` asks, with a `ConfirmDialog` or the app's discard guard. When a check names
   one dialog, look at every dialog of the app with a field in it.
   A `ConfirmDialog` with a field in `content` (the reason of a deletion) does not ask a second
   question: it shows the text again on the next opening. Keep the text in the page's state, one
   per record, and empty it only when the act has worked, never on opening or closing. The check
   cannot see that, so say it in the waiver:
   `<!-- aurora-check-ignore dialog-unsaved: the reason is there again on the next opening -->`.
5. **Open state is `bind:open` / `onOpenChange`.** A dialog or sheet that must close on Back
   in every browser owns a history entry: `historyEntry="<key>"` on `Dialog.Content`,
   `Sheet.Content` or `BottomSheet`, which needs `AuroraRoot`'s `router`. `BottomSheet`'s
   `isOpen` is the older form of this and deprecated. A dialog that asks (rule 4) closes in
   `beforeNavigate` instead, as the example does: that holds back links and a reload too.
6. **One primary action** in the footer, on the end side; cancel beside it.

## A dialog that asks before typed input is lost

`onOpenChange` tells you after the fact. A getter and a setter on `bind:open` can refuse: every
way of closing ends in your setter.

```svelte
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { beforeNavigate } from "$app/navigation";
  import { Button } from "@aurora/svelte/button";
  import { ConfirmDialog } from "@aurora/svelte/confirm-dialog";
  import { DateField } from "@aurora/svelte/date-field";
  import * as Dialog from "@aurora/svelte/dialog";
  import { FieldGroup } from "@aurora/svelte/field-group";
  import { Input } from "@aurora/svelte/input";

  type Entry = { title: string; date: string };
  type Props = { open?: boolean; entry: Entry; onsave: (entry: Entry) => void };
  let { open = $bindable(false), entry, onsave }: Props = $props();

  let form = $state<HTMLFormElement>();
  let draft = $state<Entry>({ title: "", date: "" });
  let start = "";
  let asking = $state(false);
  let lastField: HTMLElement | null = null;

  // Every opening starts from the entry as it is now. The derived value keeps
  // a new `entry` from starting over while the dialog is open.
  const shown = $derived(open);
  $effect.pre(() => {
    if (!shown) return;
    untrack(() => {
      draft = $state.snapshot(entry);
      start = JSON.stringify(draft);
    });
  });

  // A half-typed date or time leaves its value empty: only the field itself
  // knows. An empty required field reports an error too, but nobody typed.
  const halfTyped = (el: Element) =>
    el instanceof HTMLInputElement &&
    (el.validity.badInput || (el.validity.customError && el.value !== ""));
  const changed = () =>
    JSON.stringify(draft) !== start || [...(form?.elements ?? [])].some(halfTyped);

  // Every way to close ends here. Closed, the dialog still shows while it fades
  // out and holds what was just saved: then nothing asks and nothing saves.
  function setOpen(next: boolean) {
    if (next || !open || !changed()) open = next;
    else {
      // The question gives the focus back to where it finds it: to the field,
      // not to the button that was pressed.
      lastField?.focus();
      asking = true;
    }
  }
  // Back closes what is on top, not the page under it. On a reload the browser asks.
  beforeNavigate(({ cancel, type }) => {
    if (!open || (type === "leave" && !changed())) return;
    cancel();
    if (type === "leave") return;
    if (asking) asking = false;
    else setOpen(false);
  });
  // The question closes first: closed together, neither gives the focus back.
  const discard = () => void tick().then(() => (open = false));

  function save(event: SubmitEvent) {
    event.preventDefault();
    if (!open) return;
    onsave($state.snapshot(draft));
    open = false; // past setOpen: what is saved is not lost
  }
</script>

<Dialog.Root bind:open={() => open, setOpen}>
  <Dialog.Content dragToDismiss={false}>
    <Dialog.Header><Dialog.Title>Entry</Dialog.Title></Dialog.Header>
    <!-- A press outside takes the focus away before the question opens. -->
    <form
      id="entry-form"
      bind:this={form}
      onsubmit={save}
      onfocusin={(e) => (lastField = e.target as HTMLElement)}
    >
      <Dialog.Body class="form-rows">
        <FieldGroup label="Title" for="entry-title">
          <Input id="entry-title" bind:value={draft.title} />
        </FieldGroup>
        <FieldGroup label="Date" for="entry-date" required>
          <DateField id="entry-date" required bind:value={draft.date} />
        </FieldGroup>
      </Dialog.Body>
    </form>
    <Dialog.Footer>
      <Button variant="ghost" onclick={() => setOpen(false)}>Cancel</Button>
      <Button type="submit" form="entry-form">Save</Button>
    </Dialog.Footer>
    <ConfirmDialog
      bind:open={asking}
      title="Discard this entry?"
      consequence="What you typed is not saved."
      confirmLabel="Discard"
      messages={{ cancel: "Keep editing" }}
      onConfirm={discard}
      contentProps={{ returnFocus: () => lastField }}
    />
  </Dialog.Content>
</Dialog.Root>
```

- `onsave` keeps the entry at once here. For a request, await it with `pending` on
  `Dialog.Content` and set `open = false` only when it succeeded: a failed save keeps the input.
- Set `open = false` before a `goto` or a redirect of your own: while the dialog is open,
  `beforeNavigate` holds every navigation back.
- Test each way of closing with something typed: Esc, the close button, a press outside, Cancel,
  Back. Do it on a touch phone too, with a date picker opened in the dialog: there the calendar is
  a sheet with a history entry of its own, and Back closes it first. In a test, wait before a
  second Back until the address is the old one again: the question shows a moment earlier.

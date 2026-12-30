/**
 * A dialog with a form in it that closes on Esc, on a press outside or on Back
 * without a word throws away what was typed. Each dialog is judged by its own
 * body, or by the whole file when it renders a snippet, which may stand
 * elsewhere. Any sign of a guard in the file counts for all of them. A dialog
 * whose fields apply at once (a filter) has no form to lose and stays silent.
 *
 * A ConfirmDialog is the question that guards such a form, unless it holds a
 * typed field itself (the reason of a deletion). Then it guards nothing, and
 * Esc or Cancel throws the reason away. The word of `requireTyped` is a lock,
 * no input: it is asked for again on purpose.
 */
const OVERLAY = [
  "Dialog.Content",
  "DialogContent",
  "Sheet.Content",
  "SheetContent",
  "BottomSheet",
];
const TYPED =
  /<(?:input|textarea|Input|Textarea|SmartField|DateField|DateRangeField|MoneyField|NumberField|AmountField|EmailField|IbanField|HeroField|Combobox|PostcodeCity|[A-Z]\w*(?:Fields|Form))\b(?![^>]*\btype\s*=\s*["'](?:hidden|checkbox|radio|search)["'])/;
const SUBMITS = /<form\b|\btype\s*=\s*["']submit["']/;
/** A question before closing, by the names apps and the library give it. */
const GUARD =
  /<\w*(?:Discard|Unsaved|LeaveGuard)\w*|\b\w*(?:[dD]iscard|[uU]nsaved|[iI]sDirty|\bdirty)\w*\s*[(=:?&|)]/;
const MAY_NOT_CLOSE = /\bdismissible\s*=\s*\{\s*false\s*\}/;

/** The snippet a ConfirmDialog takes by name: `{content}` or `content={reason}`. */
function named(/** @type {string} */ tag, /** @type {string} */ markup) {
  const name = /\{content\}/.test(tag)
    ? "content"
    : tag.match(/\bcontent\s*=\s*\{\s*(\w+)\s*\}/)?.[1];
  if (!name) return "";
  const from = markup.search(new RegExp(`\\{#snippet\\s+${name}\\b`));
  return from < 0 ? "" : markup.slice(from, markup.indexOf("{/snippet}", from));
}

export default {
  id: "dialog-unsaved",
  level: "review",
  files: "svelte",
  finds:
    "what is typed in this dialog is gone after Esc, Cancel, a press outside or Back",
  todo: "ask before it closes with something typed in it, or, in a ConfirmDialog, show the text again on the next opening (references/dialogs.md, rule 4); one that shows it again gets a waiver that says so",
  from: "People lost a half-filled form to one press of Esc; the drag was guarded, the other ways of closing were not. A reason typed into a ConfirmDialog was gone the same way.",
  examples: {
    bad: [
      `<Dialog bind:open>
  <DialogContent dragToDismiss={false}>
    <form onsubmit={save}><Input name="note" bind:value={note} /></form>
  </DialogContent>
</Dialog>`,
      `<Dialog.Root bind:open onOpenChange={(next) => { if (!next) onclose?.(); }}>
  <Dialog.Content>
    <form method="post"><EntryFields bind:value={draft} /><Button type="submit">Save</Button></form>
  </Dialog.Content>
</Dialog.Root>`,
      `<Sheet.Root bind:open>
  <Sheet.Content><form method="post"><Textarea name="reason" /></form></Sheet.Content>
</Sheet.Root>`,
      `{#snippet fields()}<form method="post"><Input name="note" /></form>{/snippet}
<Dialog.Root bind:open><Dialog.Content>{@render fields()}</Dialog.Content></Dialog.Root>`,
      // the question holds the field itself
      `<ConfirmDialog bind:open title="Delete the file?" {onConfirm}>
  {#snippet content()}<Textarea bind:value={reason} />{/snippet}
</ConfirmDialog>`,
      // also where the field stands in a snippet beside it
      `{#snippet reason()}<Textarea bind:value={text} />{/snippet}
<ConfirmDialog bind:open title="Delete the file?" content={reason} {onConfirm} />`,
      // and so guards no other form
      `<Dialog.Root bind:open>
  <Dialog.Content><form method="post"><Input name="note" /></form></Dialog.Content>
</Dialog.Root>
<ConfirmDialog bind:open={deleting} title="Delete the file?" {onConfirm}>
  {#snippet content()}<Textarea bind:value={reason} />{/snippet}
</ConfirmDialog>`,
    ],
    good: [
      // asks itself
      `<Dialog.Root bind:open onOpenChange={(next) => { if (!next && changed) { open = true; asking = true; } }}>
  <Dialog.Content><form method="post"><Input name="note" /></form></Dialog.Content>
</Dialog.Root>
<ConfirmDialog bind:open={asking} title="Discard the entry?" />`,
      // the word that unlocks an act is no input
      `<ConfirmDialog bind:open title="Erase the member?" requireTyped={member.email} {onConfirm} />`,
      // the guard sits in a wrapper component
      `<DiscardGuard bind:open {changed}>
  <Dialog.Content><form method="post"><Input name="note" /></form></Dialog.Content>
</DiscardGuard>`,
      // the guard is a function of the app's own
      `<Dialog.Root open={open} onOpenChange={(next) => askBeforeDiscard(next)}>
  <Dialog.Content><form method="post"><Input name="note" /></form></Dialog.Content>
</Dialog.Root>`,
      // nothing typed
      `<Dialog.Root bind:open>
  <Dialog.Content><form method="post"><input type="hidden" name="id" value={id} /><Button type="submit">Send</Button></form></Dialog.Content>
</Dialog.Root>`,
      // fields that apply at once: there is nothing to lose
      `<Sheet.Root bind:open>
  <Sheet.Content><Input bind:value={query.member} /></Sheet.Content>
</Sheet.Root>`,
      // the form stands on the page, the dialog only asks
      `<form method="post"><Input name="note" /><Button type="submit">Save</Button></form>
<Dialog.Root bind:open><Dialog.Content>What the statuses mean.</Dialog.Content></Dialog.Root>`,
      // must be answered, so no way of closing it by accident
      `<Dialog.Root bind:open>
  <Dialog.Content dismissible={false}><form method="post"><Input name="note" /></form></Dialog.Content>
</Dialog.Root>`,
    ],
  },
  /** @param {{ markup: string, tags: (...names: string[]) => { index: number, tag: string, body: string }[] }} file */
  check(file) {
    const loses = (/** @type {string} */ part) =>
      SUBMITS.test(part) && TYPED.test(part);
    const questions = file.tags("ConfirmDialog");
    const asksForText = questions.filter(({ tag, body }) =>
      TYPED.test(body + named(tag, file.markup)),
    );
    const found = asksForText.map(({ index }) => ({ index }));
    if (GUARD.test(file.markup) || questions.length > asksForText.length)
      return found;
    return found.concat(
      file
        .tags(...OVERLAY)
        .filter(({ tag }) => !MAY_NOT_CLOSE.test(tag))
        .filter(({ body }) =>
          loses(/\{@render\b/.test(body) ? file.markup : body),
        )
        .map(({ index }) => ({ index })),
    );
  },
};

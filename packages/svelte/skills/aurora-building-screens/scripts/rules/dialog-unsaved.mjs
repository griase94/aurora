/**
 * A dialog with a form in it that closes on Esc, on a press outside or on Back
 * without a word throws away what was typed. The rule judges a file as one
 * dialog: it looks for a form with typed input inside an overlay and for any
 * sign of a guard. A dialog whose fields apply at once (a filter) has no form
 * to lose and stays silent.
 */
const OVERLAY = [
  "Dialog.Content",
  "DialogContent",
  "Sheet.Content",
  "SheetContent",
  "BottomSheet",
];
const TYPED =
  /<(?:input|textarea|Input|Textarea|SmartField|DateField|MoneyField|NumberField|AmountField|EmailField|IbanField|HeroField|Combobox|PostcodeCity|[A-Z]\w*(?:Fields|Form))\b(?![^>]*\btype\s*=\s*["'](?:hidden|checkbox|radio|search)["'])/;
const SUBMITS = /<form\b|\btype\s*=\s*["']submit["']/;
/** A question before closing, by the names apps and the library give it. */
const GUARD =
  /<ConfirmDialog\b|<\w*(?:Discard|Unsaved|LeaveGuard)\w*|\b\w*(?:[dD]iscard|[uU]nsaved|[iI]sDirty|\bdirty)\w*\s*[(=:?&|)]/;
const MAY_NOT_CLOSE = /\bdismissible\s*=\s*\{\s*false\s*\}/;

export default {
  id: "dialog-unsaved",
  level: "review",
  files: "svelte",
  finds:
    "a dialog with a form closes on Esc, a press outside or Back without asking",
  todo: "make sure what was typed survives every way of closing: it is there again on the next opening, or the dialog asks first (references/dialogs.md, rule 4)",
  from: "People lost a half-filled form to one press of Esc; the drag was guarded, the other ways of closing were not.",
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
    ],
    good: [
      // asks itself
      `<Dialog.Root bind:open onOpenChange={(next) => { if (!next && changed) { open = true; asking = true; } }}>
  <Dialog.Content><form method="post"><Input name="note" /></form></Dialog.Content>
</Dialog.Root>
<ConfirmDialog bind:open={asking} title="Discard the entry?" />`,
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
      // must be answered, so no way of closing it by accident
      `<Dialog.Root bind:open>
  <Dialog.Content dismissible={false}><form method="post"><Input name="note" /></form></Dialog.Content>
</Dialog.Root>`,
    ],
  },
  /** @param {{ markup: string, tags: (name: string) => { index: number, tag: string }[] }} file */
  check(file) {
    if (!SUBMITS.test(file.markup) || !TYPED.test(file.markup)) return [];
    if (GUARD.test(file.markup)) return [];
    // one finding per file: the guard, once written, serves them all
    const first = OVERLAY.flatMap((name) => file.tags(name))
      .filter(({ tag }) => !MAY_NOT_CLOSE.test(tag))
      .sort((a, b) => a.index - b.index)[0];
    return first ? [{ index: first.index }] : [];
  },
};

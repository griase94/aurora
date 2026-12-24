# Read-only fields have one look, `boxed` or `plain` (`data-aurora-readonly`)

- Every read-only field keeps the box of the editable one, with a quieter edge and a lock at the
  inline end (at the start of a hero amount or date). Input, Textarea and Combobox get their edge and ground back; the smart fields,
  DateField, PostcodeCity and any input that wears `FIELD_CLASS` get the lock. An invalid one
  shows the red edge and the alert as before, a disabled one no lock.
- `data-aurora-readonly="plain"` on the root, or on any part of a page, shows the value as a line
  of text: the look Input, Textarea and Combobox had, tighter, without insets, control height or
  lock.
  - Find: `grep -rnE "readonly" src --include='*.svelte'`.
  - Decide per page: nothing on it is editable (a detail page), then `plain` on the page's
    container; one locked field among editable ones, or a form that opens for editing, then
    leave it.
- A class of your own on a read-only field (`h-*`, `min-h-*`, `px-*`, `border-0`) counts as it
  does on an editable one, in both looks. Only the end inset is the lock's (`pe-9`, as on an
  invalid field) while a lock is drawn.
  - Find: a read-only field with a class that flattens it, in the hits above.
  - Do: remove the class and use `plain`; a `min-h-*` or `px-*` left on the field keeps its
    space there.
- `forced-colors` always shows the box and the lock.
- Check: a form with one locked field, a detail page, each in Light and Dark.

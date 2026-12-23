# A Select in a read-only field cannot be changed

- `Field.Root readonly` now locks a `Select`, and `Select` takes `readonly` itself. It keeps its
  value against pointer, keys and picker, stays in the tab order and is submitted. It looks like
  every other read-only field: the lock instead of the chevron, or a line of text under
  `data-aurora-readonly="plain"`. Before, it opened and took a new value.
- The `readonly` attribute is no longer on the `<select>`; `data-readonly` and `aria-readonly` are.
  - Find: `grep -rnE "select\[readonly|<Select" src --include='*.svelte' --include='*.css' --include='*.ts'`,
    and among the hits a Select in a `Field.Root` with `readonly`.
  - Do: a selector on `select[readonly]` becomes `select[data-readonly]`. A Select that has to stay
    open in a read-only field sets `readonly={false}`. A read-only `Combobox` or `Input` that only
    stood in for a locked Select can go back to a Select.
- While it is locked, an empty `required` Select no longer stops the submit.
- Check: a form with a locked Select: tab to it, press the down arrow, submit.

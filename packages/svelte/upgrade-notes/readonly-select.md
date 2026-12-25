# A Select in a read-only field cannot be changed

- `Field.Root readonly` now locks a `Select`, and `Select` takes `readonly` itself. It keeps its
  value against pointer, keys and picker, stays in the tab order and is submitted. It looks like
  every other read-only field: the lock instead of the chevron, or a line of text under
  `data-aurora-readonly="plain"`. Before, it opened and took a new value.
- The `readonly` attribute is no longer on the `<select>`; `data-readonly` and `aria-readonly` are.
  - Find: `grep -rnE "select\[readonly|<Select" src tests --include='*.svelte' --include='*.css' --include='*.ts'`
    (the folders your code and tests live in), and among the hits a Select in a `Field.Root` with
    `readonly`.
  - Do: a selector on `select[readonly]` becomes `select[data-readonly]`. A Select that has to stay
    open in a read-only field sets `readonly={false}`. A read-only `Combobox` or `Input` that only
    stood in for a locked Select can go back to a Select.
- While it is locked, an empty `required` Select no longer stops the submit, a form reset leaves
  its value alone, and `oninput` and `onchange` do not fire. A test that picks an option in a
  locked Select fails now: it proved the defect.
- On every Select and Combobox: the chevron and its room no longer grow when someone enlarges the
  text, and in a Select a choice that is still too long ends in "…" instead of a cut letter. At the
  usual text size only a choice that did not fit looks different. There is no value that keeps the
  old look: it cut the choice.
- Check: a form with a locked Select: tab to it, press the down arrow, submit.

```json aurora-entry
{
  "changes": [
    {
      "components": ["select"],
      "look": "changed",
      "was": "A Select in a read-only field looked like one to choose from, and opened.",
      "now": "It wears the read-only look, with the lock in place of the chevron.",
      "keep": {
        "none": "defect",
        "why": "The field said read-only and took a new value."
      },
      "design": ["fields"]
    },
    {
      "components": ["combobox", "select"],
      "look": "changed",
      "was": "The chevron grew with enlarged text and cut the choice beside it.",
      "now": "It keeps its size, and a choice that is too long ends in an ellipsis.",
      "keep": {
        "none": "accessibility",
        "why": "At 200% text the choice was not readable."
      },
      "design": ["fields"]
    }
  ]
}
```

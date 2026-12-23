# The submit guard says why a plain input, a checkbox or a radio group stopped the form

- In a form with a smart field, the sentence now stands under the control in `Field.Root`,
  `CheckboxRow` and `RadioGroup` too; before, only a `FieldGroup` showed it.
- Find: `grep -rn "setCustomValidity" src`. Do: a control that uses it as a flag
  (`setCustomValidity("invalid")`) needs a sentence there, because the text is shown and spoken.
- Find: `grep -rn "fieldproblem" src`. Do: drop a listener that draws its own text around one of
  these three. The event's `message` is `null` when the sentence is to go.
- Check: the English pack says "We still need this." instead of "Fill this in."; other packs are
  unchanged.

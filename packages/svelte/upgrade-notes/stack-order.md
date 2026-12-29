# Two stacked buttons stand in one order, the submit at the bottom

- A `FormFooter` with a `secondary` on a phone (`layout="stack"`, the default of one that is not
  `sticky`): the submit stands at the bottom, next to the thumb, and Cancel above it, as in a dialog.
  Before, the submit was on top. What is missing stands above both buttons; it stood between them.
- `layout="stack-reverse"` was this order's name. It still works and does what `stack` does.
  - Find: `grep -rn "stack-reverse" src`. Do: drop the prop.
- A test that reads the buttons' positions on a phone expects Cancel first
  (Find: `grep -rlE "FormFooter" src`, then the tests of those pages). The order of the elements,
  and so of Tab, is as it was.
- Check: a form with Cancel and Save on a phone.

```json aurora-entry
{
  "changes": [
    {
      "components": ["FormFooter"],
      "look": "changed",
      "was": "On a phone the submit stood on top of a second button, and what is missing between the two.",
      "now": "The submit stands at the bottom, the second button above it, and what is missing above both.",
      "why": "One order for stacked buttons everywhere: a dialog already had it, and the action is next to the thumb.",
      "keep": {
        "none": "removed",
        "why": "The other order is gone: a person who meets both orders in one app presses the wrong button."
      },
      "design": ["forms"]
    }
  ]
}
```

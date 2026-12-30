# SegmentedControl takes `items`, joins a Field and submits its value

- SegmentedControl speaks the names of the other choice controls: `items` instead of `options`,
  `onValueChange` instead of `onChange`, `aria-label` instead of `ariaLabel`, and `size`,
  `iconOnly` and `stretch` instead of `variant`. The old names still work and look the same.
- New: `name`, `form`, `required`, `disabled`, `readonly` and `invalid`; a reason instead of
  `disabled: true` on an item; `getIcon` for icon components; items of any shape with `getKey`
  and `getLabel`.
- Inside a `Field.Root` it now joins the Field: the label focuses it, and the Field's name,
  description, error, `required` and `disabled` reach it. With a name on the Field its value is
  submitted. With an `aria-label` or `aria-labelledby` of its own and no `name` it stays out of
  the Field; drop the label, and it joins.
- With nothing chosen, the first arrow key goes from the focused segment to the next one, as in
  native radios; before, it chose the first.
- `aria-invalid="true"` on it now draws the red edge.
- The reason of a segment that is off (`disabled: "..."`) now stands in a bubble over the segment
  under the pointer or with the keyboard focus, and after a tap; before, it was the browser's
  tooltip, which neither a finger nor the keyboard could open. With `iconOnly` the `title` is the
  label alone. Tests that read the reason from `title` read it from the description now
  (`aria-describedby`).
- `SegmentedOption.disabled` is `boolean | string`: code that hands it on as a boolean needs
  `!!option.disabled`.
- Find: `grep -rnE "<SegmentedControl( |$)" src tests`.
- Do: `pnpm exec aurora-codemods --rule choice-controls --write src`. It renames the props and
  lists what it leaves: spreads, a computed `variant`, a `variant` beside a computed `size`,
  `stretch` or `iconOnly`, tags with an old and a new name, and `variant="lens"`, which is Tabs
  with `variant="segmented"`.
- Do: remove a hidden input written beside a SegmentedControl once the control has the `name`,
  or the value is submitted twice.
- Decide: where a segment is off for a reason a person can act on, write the reason as
  `disabled: "..."`.
- Check: in a Field with another control, give the SegmentedControl a label of its own and no
  `name`; without one it takes the Field's name, label and error if it stands first.
- Check: code that styles `[data-state="on"]` keeps working. Items typed with literal keys give
  `onValueChange` that type, so a `value` typed as plain `string` beside them is a type error now.

```json aurora-entry
{
  "changes": [
    {
      "components": ["segmented-control"],
      "look": "changed",
      "was": "The reason of a segment that is off was the browser's tooltip; aria-invalid drew nothing.",
      "now": "The reason stands in a bubble on hover, focus and tap; an invalid switch has the red edge of the fields.",
      "keep": {
        "none": "accessibility",
        "why": "Neither a finger nor the keyboard could open the reason, and an error could not be seen."
      },
      "design": ["type"]
    },
    {
      "components": ["gate-line", "list-query", "list-toolbar", "toast"],
      "look": "same",
      "why": "They draw the same control under its new names."
    },
    {
      "components": ["tabs"],
      "look": "same",
      "why": "Tabs share the segment's class file; the added classes belong to the reason bubble."
    }
  ]
}
```

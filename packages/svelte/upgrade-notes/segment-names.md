# SegmentedControl takes `items`, joins a Field and submits its value

- SegmentedControl speaks the names of the other choice controls: `items` instead of `options`,
  `onValueChange` instead of `onChange`, `aria-label` instead of `ariaLabel`, and `size`,
  `iconOnly` and `stretch` instead of `variant`. The old names still work and look the same.
- New: `name`, `form`, `required`, `readonly` and `invalid`; `getIcon` for icon components; items
  of any shape with `getKey`, `getLabel` and `getDisabled`.
- Inside a `Field.Root` it now joins the Field: the label focuses it, and the Field's name,
  description, error, `required` and `disabled` reach it. With a name on the Field its value is
  submitted. With an `aria-label` or `aria-labelledby` of its own and no `name` it stays out of
  the Field; drop the label, and it joins.
- `aria-invalid="true"` on it now draws the red edge.
- The reason of a segment that is off (`disabled: "..."`) now stands in a bubble over the segment
  under the pointer or with the keyboard focus, and after a tap; before, it was the browser's
  tooltip, which neither a finger nor the keyboard could open. With `iconOnly` the `title` is the
  label alone.
- A control without a name is no type error any more, since a Field may give it one; in
  development it warns instead.
- Markup: without `variant` there is no `data-variant` on the track. A GateLine (`gate`) and the
  view switch of a ListHead (`icons`) have none now, nor has a tag the codemod moved. The text of
  a reason is a hidden child of its segment, so it is part of the segment's `textContent`; the
  accessible name is as before.
- Find: `grep -rnE "<SegmentedControl( |$)" src tests`, and
  `grep -rnE "data-variant.{0,4}(default|gate|field|icons|lens)" src tests` for selectors.
- Tests: `grep -rnE -A6 "SegmentedControl|segmented-control|radiogroup" src tests | grep -E "title|TextContent|textContent"`.
  Read a reason as the segment's description (`getByRole("radio", { description })`), and a segment
  by its name.
- Do: `pnpm exec aurora-codemods --rule choice-controls --write src`. It renames the props and
  lists what it leaves: spreads, a computed `variant`, a `variant` beside a computed `size`,
  `stretch` or `iconOnly`, tags with an old and a new name, and `variant="lens"`, which is Tabs
  with `variant="segmented"`.
- Do: remove a hidden input written beside a SegmentedControl once the control has the `name`,
  or the value is submitted twice. But a chosen segment that is off (a closed year that is shown) is
  not submitted and does not answer `required`: keep the hidden input there and give the control no
  `name`, or leave that segment on and make the whole control `readonly`, which submits its value.
- Check: in a Field with another control, give the SegmentedControl a label of its own and no
  `name`; without one it takes the Field's name, label and error if it stands first.
- Check: a wrapper of your own that hands typed props to SegmentedControl, since the component is
  generic now. Items typed with literal keys give `onValueChange` that type, so a `value` typed as
  plain `string` beside them is a type error.

```json aurora-entry
{
  "changes": [
    {
      "components": ["segmented-control", "list-toolbar"],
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
      "components": ["gate-line", "list-query", "toast"],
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

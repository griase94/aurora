# Choice controls: a lighter mark, the box on the label's first line

- The empty mark of Checkbox, RadioGroup and OptionGrid is 1.5 px instead of 2 px, and a
  checkbox stands on the first line of its label instead of the middle. RadioGroup sets its own
  type: labels 15 px (`sm` 13, `xl` 18), the legend 13 px. OptionGrid's options wear the field's
  edge.
- Find: `grep -rn "<Checkbox" src` and look at the ones whose children are taller than a line
  (a card, a row of data). Where the middle is right: `labelClass="items-center"`.
- Decide: `data-aurora-edges="strong"` on the root or any part keeps 2 px (it also draws the
  fields' edges at full strength); `--au-edges-mark-width` in a `custom` scope sets another width.
  A standard-density screen draws 1.5 px as one pixel.
- Do: a Checkbox or CheckboxRow in a read-only Field can no longer be changed, and a CheckboxRow
  in a disabled Field is disabled. One that must stay active passes `readonly={false}` or
  `disabled={false}`. A read-only choice control no longer stops a form because it is required.
- Check: tests and styles that find a Checklist's rows by `div` use `.ck-item`; it is a `<ul>`
  with `<li>` rows now, and `data-testid` sits on the `<ul>`.

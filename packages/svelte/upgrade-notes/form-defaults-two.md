# A hint keeps its distance, and a form in a dialog stands closer

- A field with a hint (`hint` on `FieldGroup` or a smart field, `description` on `Field.Root`) in a
  form keeps the whole gap below it, 16 px to the next label (10 px at `dense`). It was 9 px, so
  the hint read as the next field's. Such a field takes 7 px more at `tight`, `snug` and `regular`;
  an error or a question in the hint's place still moves nothing. A hint that you set and clear at
  run time moves the fields below it by those 7 px, also at `regular`: keep it set.
  - Remove a margin you added under a field with a hint. Find: `grep -rnE "hint=|description=" src`.
- A sentence that comes later (an error, a question, "Looks good.") keeps that gap too, at every
  pitch closer than `regular`, so all sentences of a form stand alike. It was 9 px, and nothing
  brings that back: the field that said something stood nearest to the next one. At `regular`
  nothing changes: a sentence fits there and moves nothing.
- A form in a `Dialog` or `Sheet` that names no rhythm stands 10 px apart, frame to next label, and
  from 640 px on 16 px; it was 16 px, and 20 px from 768 px on. This is `formRhythm="auto"`.
  - Keep the page's pitch there: name one, `rhythm="snug"` on the `Fieldset`, or
    `{...formRhythmAttrs("snug")}` on the dialog's form. A rhythm named on `AuroraRoot` or in
    `provideAurora` holds in dialogs as before.
  - A length of your own (`--au-form-row-gap`) on `:root` does not reach them, as before: set it on
    the dialog's form.
    Find: `grep -rn "form-row-gap" src`.
- New: `formRhythm="dense"` is that 10 px pitch by name, with 4 px between a label and its control.
  `--au-form-row-gap` now takes any length from `0.625rem` up.
- A stacked `HeroPair` in a form keeps the form's gap (it was 12 px everywhere). Remove `gap-y-*`
  from it. Find: `grep -rn "<HeroPair" src`.
- The calendar button in a `DateField` stays 44 px wide when someone enlarges the text; it grew with
  it and cut the year of the date at 200 % on a phone. At the usual text size nothing changes, so
  there is nothing to keep.
- An `EmailField` with `asciiOnly` no longer keeps an empty second row on a phone in a form at
  `tight` or `snug`.
- A row of fields inside a form (`grid gap-4`) that stacks on a phone: give it the class
  `form-rows` and `gap-x-4`, so it keeps the form's pitch in a dialog too.
- Check: the longest dialog form at 390 and 1440 px, and a form with hints.

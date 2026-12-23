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

```json aurora-entry
{
  "changes": [
    {
      "components": ["field-group", "fieldset"],
      "look": "changed",
      "was": "A form in a Dialog or a Sheet stood at the page's pitch: 16px, and 20px from 768px on.",
      "now": "It stands 10px apart on a phone and 16px from 640px on.",
      "why": "An overlay is a column of its own, and the whole form should be in view.",
      "keep": {
        "css": [
          ":is([data-slot=\"dialog-content\"], [data-slot=\"sheet-content\"]):is([data-aurora-form-rhythm=\"auto\"], [data-aurora-density]:not([data-aurora-form-rhythm]), :not([data-aurora-form-rhythm], [data-aurora-form-rhythm]:not([data-aurora-form-rhythm=\"auto\"]) *))[data-slot], :is([data-slot=\"dialog-content\"], [data-slot=\"sheet-content\"]) :is([data-aurora-form-rhythm=\"auto\"], [data-aurora-density]:not([data-aurora-form-rhythm], [data-app-form-rhythm]:not([data-app-form-rhythm=\"auto\"])))[data-aurora-form-rhythm=\"auto\"], :is([data-slot=\"dialog-content\"], [data-slot=\"sheet-content\"]) [data-aurora-density]:not([data-aurora-form-rhythm], [data-app-form-rhythm]:not([data-app-form-rhythm=\"auto\"]))[data-aurora-density] { --au-form-row-gap: 1rem; }",
          "@media (width >= 48rem) { :is([data-slot=\"dialog-content\"], [data-slot=\"sheet-content\"]):is([data-aurora-form-rhythm=\"auto\"], [data-aurora-density]:not([data-aurora-form-rhythm]), :not([data-aurora-form-rhythm], [data-aurora-form-rhythm]:not([data-aurora-form-rhythm=\"auto\"]) *))[data-slot]:not([data-aurora-density=\"compact\"], [data-aurora-density=\"compact\"] *), :is([data-slot=\"dialog-content\"], [data-slot=\"sheet-content\"]) :is([data-aurora-form-rhythm=\"auto\"], [data-aurora-density]:not([data-aurora-form-rhythm], [data-app-form-rhythm]:not([data-app-form-rhythm=\"auto\"])))[data-aurora-form-rhythm=\"auto\"]:not([data-aurora-density=\"compact\"], [data-aurora-density=\"compact\"] *), :is([data-slot=\"dialog-content\"], [data-slot=\"sheet-content\"]) [data-aurora-density]:not([data-aurora-form-rhythm], [data-app-form-rhythm]:not([data-app-form-rhythm=\"auto\"]))[data-aurora-density]:not([data-aurora-density=\"compact\"], [data-aurora-density=\"compact\"] *) { --au-form-row-gap: 1.25rem; } }"
        ]
      },
      "design": ["forms", "overlays"]
    },
    {
      "components": ["field", "field-group", "postcode-city", "smart-field"],
      "look": "changed",
      "was": "The next label followed a hint, and at a close pitch an error, after 9px.",
      "now": "It follows after the form's whole gap, 16px, or 10px in the closest form.",
      "keep": {
        "none": "defect",
        "why": "A hint read as the next field's, and the one pitch of a form did not hold below it."
      },
      "design": ["forms", "fields"]
    },
    {
      "components": ["smart-field", "field-group"],
      "look": "changed",
      "was": "On a phone an EmailField with asciiOnly kept an empty second row at a pitch under 32px.",
      "now": "It stands at the distance of every other field.",
      "keep": {
        "none": "defect",
        "why": "The one pitch of a form did not hold there."
      },
      "design": ["forms"]
    },
    {
      "components": ["hero-field"],
      "look": "changed",
      "was": "A HeroPair that stacks kept 12px between its two fields.",
      "now": "In a form it keeps the form's gap; outside one it is 12px still.",
      "keep": {
        "css": ".hero-pair-grid.hero-pair-grid { row-gap: 0.75rem; }"
      },
      "design": ["forms"]
    },
    {
      "components": ["date-field"],
      "look": "changed",
      "was": "The calendar button of a DateField grew with enlarged text and cut the year at 200%.",
      "now": "It stays 44px wide at every text size.",
      "keep": {
        "none": "accessibility",
        "why": "The date was not readable at 200% text."
      },
      "design": ["fields"]
    }
  ]
}
```

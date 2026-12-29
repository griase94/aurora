# Fields in a narrow column show their whole value, and a locked field gives no example

- `NumberField`: a number is no longer cut in a narrow column ("1,2…" for 1,234,567.891). The step buttons go first
  (the arrow keys still step), then number and unit are set smaller, down to 12 px, then the unit goes. On its own width
  a long number with a unit is a few pixels wider, so an invalid one is not cut by its mark.
- `NumberField` with a unit: the alert of an invalid number stands at the end of the field, before the step buttons, as in
  every other field; it stood beside the unit. With short limits (0 to 24) the buttons stay in a narrow column.
  A right-aligned number that is read-only stays at the right, beside its lock.
- `DateField engine="smart"` in half a column: a status (alert, question, ring) stands where the calendar's glyph stands,
  in full size and on the text's line; it was small, on the glyph's corner. The calendar's button is still there and
  opens as before; its glyph is back under a pointer, with the keyboard's focus and while the calendar is open. A check
  shows while the person is in the field.
- The focus ring of a smart date's calendar button stands 5 px in from the field's edge (it was 2), clear of a status beside it.
- A large date in half of a card on a 320 px phone is 14 px at rest, so its year shows; under a finger it is 16 px. With
  `engine="mask"` its calendar button is 24 px wide there again (it had grown to 44 px and cut the year).
- `MoneyField size="hero"` and `AmountField`: the € is never larger than its figure.
- The calendar on a 320 px phone shows the month's whole name.
- `IbanField` on a 320 px phone: the groups of an IBAN stand a little closer, so a German one is larger at rest,
  and less of its start is out of view while someone types at its end.
- `GateLine`: where an option's label does not fit on one line, the options wrap, two of them each to a full row;
  the label broke into two lines inside its chip. In a gate narrower than 22rem the options' icons are left out.
- An `Input`, a `Textarea` or any other text field that is disabled or read-only does not show its placeholder: an example
  there reads as a value. This is a rule in `base.css`, so an app's own inputs follow it.
  - Find: an input whose placeholder says what to do while it is locked ("Choose a country first", a `readonly` one that opens a
    picker), `grep -rnE "readonly|disabled" src --include="*.svelte"`.
    Its prompt is gone.
  - Show it as before: `--au-locked-placeholder: 1` on the app or on a part of it.
- `smartSubmitGuard`: where the page answers a refused submit with something above the fields (an `ErrorSummary`), the field
  that takes the focus is scrolled back into view, to the middle of the window. An app that scrolls there itself can drop it.
- Check: number fields, dates and amounts at 320 px and in two columns on a phone; disabled forms.

```json aurora-entry
{
  "changes": [
    {
      "components": ["number-field"],
      "look": "changed",
      "was": "A number too long for its column ended in an ellipsis while its unit and buttons stayed.",
      "now": "The step buttons go first, then the type gets smaller, then the unit goes; the number stays whole.",
      "keep": {
        "none": "defect",
        "why": "A cut number reads as another number."
      },
      "design": ["fields"]
    },
    {
      "components": ["number-field"],
      "look": "changed",
      "was": "The alert of an invalid number with a unit stood beside the unit, in the middle of a wide field.",
      "now": "It stands at the end, before the step buttons.",
      "why": "Every field has its mark at the end.",
      "keep": {
        "manual": "In a stylesheet of the app, outside its layers: [data-slot=\"number-field\"] > [data-slot=\"input-status\"]:not([data-status=\"readonly\"]) { margin-inline: 0 auto; } Not on a field with align=\"end\": there the number would move to the start."
      },
      "design": ["fields"]
    },
    {
      "components": ["date-field", "smart-field"],
      "look": "changed",
      "was": "In half a column the status of a smart date was a small mark on the corner of the calendar glyph, and the focus ring of its button touched a status beside it.",
      "now": "The status stands in the glyph's place at full size while it shows, and the ring stands clear of it.",
      "keep": {
        "none": "defect",
        "why": "Two marks were drawn over each other."
      },
      "design": ["fields"]
    },
    {
      "components": ["date-field", "hero-field"],
      "look": "changed",
      "was": "At 320 px a large date lost its year and the calendar cut the month's name.",
      "now": "Both show whole: the date is 14 px at rest, the calendar's row gives up its own air.",
      "keep": {
        "none": "defect",
        "why": "A cut date or month cannot be read."
      },
      "design": ["fields"]
    },
    {
      "components": ["money-field", "hero-field"],
      "look": "changed",
      "was": "In a narrow column the figure of a large amount got smaller and its currency sign did not.",
      "now": "The sign is never larger than its figure.",
      "keep": {
        "none": "defect",
        "why": "The sign outweighed the amount."
      },
      "design": ["fields"]
    },
    {
      "components": ["iban-field"],
      "look": "changed",
      "was": "On a 320 px phone a German IBAN lost its country under the edge while the caret stood at its end.",
      "now": "Its groups stand a little closer there: about half as much of it is out of view, and at rest it is a little larger.",
      "keep": {
        "none": "defect",
        "why": "The part that was cut is the part a person compares."
      },
      "design": ["fields"]
    },
    {
      "components": ["gate-line"],
      "look": "changed",
      "was": "A label too long for its half broke into two lines inside its chip.",
      "now": "The options wrap, two of them each to a full row, and a narrow gate shows no icons.",
      "keep": {
        "none": "defect",
        "why": "Two lines touched the edges of a chip made for one, and the halves looked unequal."
      },
      "design": ["fields"]
    },
    {
      "components": [
        "styles",
        "input",
        "textarea",
        "field",
        "field-group",
        "smart-field"
      ],
      "look": "changed",
      "was": "A disabled or read-only field showed its placeholder in the ink of a value.",
      "now": "It shows none.",
      "why": "An example in a field nobody can type in reads as what stands in it.",
      "keep": {
        "css": ":root { --au-locked-placeholder: 1; }"
      },
      "design": ["fields"]
    }
  ]
}
```

# The fields of a form group stand at one pitch

- Fields inside `Fieldset.Root` sit 32 px apart, frame to next label, whatever they have to
  say. The container gives 16 px of it and the field the rest. A `Field.Root` with nothing to
  say is 6 px shorter, one with a description 4 px.
- Find: `grep -rn "Fieldset.Root" src`.
- Do: a grid or column of your own around the fields keeps `gap-4`; another gap shifts the
  pitch by the difference. A hand-made section (a `div` around the fields) opts in with the
  class `form-rows` beside `flex flex-col` or `grid`, which replaces its `gap-*`. On a row
  where a button stands beside a field, spread `formRhythmAttrs("tight")`, so both end on one
  line.
- Decide: a denser look, near the older one, is `rhythm="tight"` on the group or `formRhythm="tight"` on
  `AuroraRoot`; `snug` and `roomy` stand between and beyond. Under `tight` a smart field keeps no row under itself, which it did before.
- Check: a form with an error and one with a hint, on a phone.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "fieldset",
        "field-group",
        "smart-field",
        "postcode-city"
      ],
      "look": "changed",
      "was": "In a fieldset a plain field ended at its frame or its sentence, 16px before the next label, and a smart field kept a row of 28px under itself.",
      "now": "Every field of a fieldset stands 32px before the next label, with its sentence inside that room.",
      "keep": {
        "css": [
          "[data-slot=\"fieldset\"]:not([data-aurora-form-rhythm], [data-app-form-rhythm]) { --_form-rows: initial; --_form-pitch: 1rem; --_line-min: initial; --_line-below: initial; --_rest-lift: initial; --_chip-h: initial; }",
          "[data-slot=\"fieldset\"]:not([data-aurora-form-rhythm], [data-app-form-rhythm]) [data-chips][data-chips] { margin-block: 0; }",
          "[data-slot=\"postcode-city\"] > [data-slot=\"field-group\"][data-slot] { --_form-rows: initial; }",
          "[data-density=\"compact\"] .smart-line[data-smart-line]:not([data-room-below]) { --smart-line-min: 1.5rem; }"
        ]
      },
      "design": [
        "forms",
        "fields"
      ]
    },
    {
      "components": [
        "field"
      ],
      "look": "changed",
      "was": "A Field without a sentence kept a gap of 6px under its control, one with a description 4px under it.",
      "now": "The empty line takes no room.",
      "keep": {
        "css": [
          "[data-slot=\"field-line\"][data-slot][data-empty], [data-slot=\"field-line\"][data-slot] > [data-slot=\"field-error-live\"]:empty { position: static; }",
          "[data-slot=\"field-line\"][data-slot][data-empty] { margin-block-start: -0.375rem; }"
        ]
      },
      "design": [
        "forms",
        "fields"
      ]
    },
    {
      "components": [
        "aurora-root",
        "dialog",
        "sheet",
        "date-field"
      ],
      "look": "same",
      "why": "The root and the overlays only pass on a rhythm that the app names, and the row of quick picks keeps its 28px."
    }
  ]
}
```

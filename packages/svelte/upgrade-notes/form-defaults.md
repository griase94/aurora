# Forms start closer, and follow the screen

- The fields of a form (`Fieldset.Root`, or the class `form-rows`) stand 16 px apart on a phone
  and 20 px from 768 px on, frame to next label; it was 32 px everywhere. The value is
  `formRhythm="auto"`. A sentence under a field now moves what follows by up to a line.
  Two sections (`Fieldset.Root variant="section"`) in a form with the class `form-rows` follow:
  40 px apart on a phone, 48 px from 768 px on, 64 px as before at `regular`. In a stack of your
  own they come 4 to 8 px closer, and a section that ends with a plain empty field no longer
  stands closer to the next one than a section that ends with any other field.
  - Keep the older pitch, where nothing moves: `formRhythm="regular"` on `AuroraRoot`, or
    `rhythm="regular"` on one group. An app that calls `provideAurora` itself names it there, for
    dialogs and sheets, and as `data-aurora-form-rhythm="regular"` on `<html>`, for its pages.
    A part with a density of its own starts afresh, so name the rhythm there again:
    `{...formRhythmAttrs("regular")}`. Find: `grep -rnE "data-aurora-density|densityAttrs" src`.
  - An own rule that counts on 32 px reads `--au-form-row-gap` instead.
    Find: `grep -rnE "form-row-gap|formRhythm|rhythm=" src`.
- Below 360 px a smart field in such a form no longer keeps a second empty row at the closer
  pitches: every field stands at the same distance.
- In a column too narrow for one row, the two halves of a `PostcodeCity` stand 16 px apart, as
  two fields do; it was 12.
- The padding of a `CheckboxRow` in a form lies in the form's gap: the box stands at the pitch
  of the fields, 8 px closer than before, and two rows touch. What follows a group of checkboxes
  (`Fieldset.Root` in the form) stands a full pitch away.
- The quick picks of a `DateField` stand in the frame from 768 px on, where they fit, and in the
  row under it on a phone. The value is `quickAt="auto"`.
  - Keep them under the frame everywhere: `dateQuickAt="line"` on `AuroraRoot`.
  - In the frame they go with the first character, and a field that holds a date shows none. A
    test that presses a pick there, or a second one after the first, names `quickAt="line"` or
    clears the field first. Unit tests in happy-dom count as a wide screen (1024 px).
- The groups of an IBAN have a plain word space between them, in `IbanField` and `IbanText`.
  - Keep the tighter one: `tightGroups` on both.
- New: `numberSteppers` on `AuroraRoot` names where the step buttons of every `NumberField` stand.
- Check: the longest form of the app at 390 and 1440 px, once with an error in it.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "field-group",
        "fieldset",
        "tokens"
      ],
      "look": "changed",
      "was": "The fields of a form stood 32px apart, frame to next label, and two sections 64px.",
      "now": "They stand 16px apart on a phone and 20px from 768px on; sections follow with 40px and 48px.",
      "why": "A form was much longer than what it asks, on a phone most of all.",
      "keep": {
        "css": [
          ":where(:root, [data-aurora-brand], [data-theme]):where(:not([data-aurora-density=\"compact\"], [data-aurora-density] *)), :where([data-aurora-density]:not([data-aurora-density=\"compact\"])) { --au-form-row-gap: 2rem; }",
          "[data-slot=\"fieldset\"][data-variant=\"section\"] + [data-slot=\"fieldset\"][data-variant=\"section\"][data-variant] { margin-block-start: 2rem; }",
          ":is([data-slot=\"fieldset\"], .form-rows):not(:is([data-slot=\"fieldset\"], .form-rows) *):has(+ [data-slot=\"fieldset\"]) > [data-line=\"empty\"][data-line]:last-child { padding-block-end: 0; }"
        ]
      },
      "design": [
        "forms",
        "fields"
      ]
    },
    {
      "components": [
        "field-group",
        "fieldset"
      ],
      "look": "changed",
      "was": "A CheckboxRow in a form kept its padding beside the gap, and what followed a group of them stood 16px away.",
      "now": "The padding lies in the gap, so the box stands at the pitch of the fields, and what follows a group stands a full pitch away.",
      "keep": {
        "css": [
          ":is([data-slot=\"fieldset\"], .form-rows) > [data-slot=\"checkbox-row\"][data-slot] { margin-block: 0; }",
          ":is([data-slot=\"fieldset\"], .form-rows) > [data-slot=\"fieldset\"][data-variant=\"group\"][data-variant]:not(:has([data-slot=\"field-label\"], [data-slot=\"field-group\"])) + :not([data-slot=\"checkbox-row\"], [data-slot=\"fieldset-line\"], [data-slot=\"field\"]:not(:has([data-slot=\"field-label\"]))) { margin-block-start: 0; }"
        ]
      },
      "design": [
        "forms",
        "fields"
      ]
    },
    {
      "components": [
        "field-group",
        "postcode-city"
      ],
      "look": "changed",
      "was": "At a pitch under 32px (a compact form, say) a smart field kept a second empty row below 360px, and a PostcodeCity kept 6px more under itself than the other fields.",
      "now": "Every field of a form stands at the same distance from the next one.",
      "keep": {
        "none": "defect",
        "why": "The one pitch of a form did not hold there."
      },
      "design": [
        "forms"
      ]
    },
    {
      "components": [
        "postcode-city"
      ],
      "look": "changed",
      "was": "In a column too narrow for one row, the postcode and the city stood 12px apart.",
      "now": "They stand 16px apart, as two fields do.",
      "keep": {
        "css": "[data-slot=\"postcode-city\"][data-narrow][data-narrow][data-narrow] > .pc-half + .pc-half { margin-top: 0.75rem; }"
      },
      "design": [
        "forms"
      ]
    },
    {
      "components": [
        "date-field"
      ],
      "look": "changed",
      "was": "The quick picks of a DateField stood in the row under its frame.",
      "now": "From 768px on they stand in the frame while it is empty, where they fit; on a phone they stay under it.",
      "keep": {
        "prop": {
          "component": "AuroraRoot",
          "name": "dateQuickAt",
          "value": "line"
        }
      },
      "design": [
        "fields"
      ]
    },
    {
      "components": [
        "iban-field"
      ],
      "look": "changed",
      "was": "The groups of an IBAN in an IbanField stood a little closer than a word space.",
      "now": "A plain word space stands between them.",
      "keep": {
        "prop": {
          "component": "IbanField",
          "name": "tightGroups",
          "value": "{true}"
        }
      },
      "design": [
        "fields",
        "type"
      ]
    },
    {
      "components": [
        "iban-field"
      ],
      "look": "changed",
      "was": "The groups of an IBAN in an IbanText stood a little closer than a word space.",
      "now": "A plain word space stands between them.",
      "keep": {
        "css": ".iban-text[data-slot=\"iban-text\"][data-slot] { word-spacing: -0.12em; }"
      },
      "design": [
        "type"
      ]
    },
    {
      "components": [
        "_shared",
        "aurora-root",
        "number-field",
        "smart-field"
      ],
      "look": "same",
      "why": "The context and the root pass on two more defaults, a NumberField reads one of them, and the row of quick picks takes its 28px from the stylesheet."
    }
  ]
}
```

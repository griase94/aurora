# A form on a phone stands closer: 12 px from field to label

- Under 768 px a form without a rhythm of its own (`formRhythm` unset or `auto`) keeps 12 px from a
  field's frame to the next label, on a page and in a `Dialog` or `Sheet`. The label comes closer to
  its control too, 5 px instead of 6, so it still reads as that field's. From 768 px on nothing changes:
  20 px on a page, 16 in a dialog.
  Before, it was 16 px on a page, and in a dialog 10 under 640 px and 16 from there.
- What follows from the pitch comes along on a phone: two sections of a form stand 32 px apart (40
  before), a `FormFooter` in the flow of a form 24 px under the last field (28 before).
- The rhythm `dense` is 12 px (10 before), wherever it is named.
- A `compact` density starts at 12 px on a phone too (16 before) and has 16 from 768 px on, as before.
  - Keep one of the other distances for the whole app: `formRhythm="tight"` on `AuroraRoot` is 16 px and
    `"snug"` 20, at every width.
  - Keep 16 px on phones alone, with 20 on wide screens: the recipe below.
  - An own rule that counts on 16 px reads `--au-form-row-gap` instead.
    Find: `grep -rnE "form-row-gap|formRhythm|rhythm=" src`.
- Check: the longest form at 320 and 390 px, once empty and once sent with errors.

```json aurora-entry
{
  "changes": [
    {
      "components": ["field-group", "fieldset", "FormFooter", "tokens"],
      "look": "changed",
      "was": "On a phone two fields of a form stood 16px apart, in a Dialog or Sheet 10px and from 640px on 16px. The form rhythm `dense` was 10px.",
      "now": "On a phone they stand 12px apart, on a page and in a Dialog or Sheet alike. The form rhythm `dense` is 12px.",
      "why": "A form on a phone took too many screens; at 12px more of it is in view and each label still stands clearly nearer to its own field.",
      "keep": {
        "css": [
          "@media (width < 48rem) { :where([data-aurora-brand], [data-theme]):where(:not([data-aurora-density] *)), :where([data-aurora-density]) { --au-form-row-gap: 1rem; } }",
          "@media (width < 48rem) { [data-aurora-form-rhythm][data-aurora-form-rhythm=\"auto\"], [data-app-form-rhythm][data-app-form-rhythm=\"auto\"]:not([data-aurora-form-rhythm]):is([data-aurora-density], :not([data-aurora-form-rhythm] *)) { --au-form-row-gap: 1rem; } }",
          "[data-aurora-form-rhythm][data-aurora-form-rhythm=\"dense\"], [data-app-form-rhythm][data-app-form-rhythm=\"dense\"]:not([data-aurora-form-rhythm]):is([data-aurora-density], :not([data-aurora-form-rhythm] *)) { --au-form-row-gap: 0.625rem; }",
          "@media (width < 40rem) { :is([data-slot=\"dialog-content\"], [data-slot=\"sheet-content\"])[data-slot]:is([data-aurora-form-rhythm=\"auto\"], [data-aurora-density]:not([data-aurora-form-rhythm]), :not([data-aurora-form-rhythm], [data-aurora-form-rhythm]:not([data-aurora-form-rhythm=\"auto\"]) *)), :is([data-slot=\"dialog-content\"], [data-slot=\"sheet-content\"])[data-slot] :is([data-aurora-form-rhythm=\"auto\"], [data-aurora-density]:not([data-aurora-form-rhythm], [data-app-form-rhythm]:not([data-app-form-rhythm=\"auto\"]))) { --au-form-row-gap: 0.625rem; } }",
          "@media (40rem <= width < 48rem) { :is([data-slot=\"dialog-content\"], [data-slot=\"sheet-content\"])[data-slot]:is([data-aurora-form-rhythm=\"auto\"], [data-aurora-density]:not([data-aurora-form-rhythm]), :not([data-aurora-form-rhythm], [data-aurora-form-rhythm]:not([data-aurora-form-rhythm=\"auto\"]) *)), :is([data-slot=\"dialog-content\"], [data-slot=\"sheet-content\"])[data-slot] :is([data-aurora-form-rhythm=\"auto\"], [data-aurora-density]:not([data-aurora-form-rhythm], [data-app-form-rhythm]:not([data-app-form-rhythm=\"auto\"]))) { --au-form-row-gap: 1rem; } }"
        ],
        "hooks": ["--au-form-row-gap"]
      },
      "design": ["forms", "overlays"]
    }
  ]
}
```

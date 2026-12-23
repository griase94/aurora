# A hero amount or date is as white as the fields beside it

- AmountField and the `size="hero"` MoneyField and DateField wear the ground of every other
  field (`--au-surface-raised`). The shallow well (`--au-surface-hero`) stays on a card, a
  dialog, a sheet and a popover. In a tinted part of one (`bg-muted`, `bg-secondary`,
  `bg-accent`) the field changes from the well to the other fields' ground.
- The fields no longer read `--amount-surface`. Reading that name in app CSS keeps working.
- Find: `grep -rnE "amount-surface|au-surface-hero" src`, and the forms with a hero field on a
  flat box of your own (`bg-card` without a `shadow-elev-*` class).
- Do: an app that sets `--amount-surface` names `--au-field-hero-surface` instead. It keeps
  that colour everywhere, inside a nested brand or mode scope too.
- Decide: a flat box that should keep the well says it is a card with
  `--au-field-hero-ground: var(--au-surface-hero)`. To keep the well everywhere:
  `[data-aurora-brand], [data-theme] { --au-field-hero-surface: var(--au-surface-hero); }`.
- Check: a form with a hero amount on the page's own ground, in Light and Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "hero-field",
        "money-field",
        "date-field",
        "styles"
      ],
      "look": "changed",
      "was": "An AmountField, a hero MoneyField and a hero DateField wore the shallow well everywhere.",
      "now": "They wear the ground of every other field, and the well only on a card, a dialog, a sheet or a popover.",
      "why": "On a tinted page the well read as a disabled field.",
      "keep": {
        "css": "[data-aurora-brand], [data-theme] { --au-field-hero-surface: var(--amount-surface, var(--au-surface-hero)); }"
      },
      "design": [
        "fields",
        "colour"
      ]
    },
    {
      "components": [
        "tokens"
      ],
      "look": "same",
      "why": "The contrast check covers one more pair."
    }
  ]
}
```

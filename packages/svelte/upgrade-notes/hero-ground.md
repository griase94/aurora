# A hero amount or date is as white as the fields beside it

- AmountField and the `size="hero"` MoneyField and DateField wear the ground of every other
  field (`--au-surface-raised`). The shallow well (`--au-surface-hero`) stays on a card, a
  dialog, a sheet and a popover, so nothing changes there.
- Find: `grep -rnE "amount-surface|au-surface-hero" src`, and the forms with a hero field on a
  flat box of your own (`bg-card` without a `shadow-elev-*` class).
- Do: `--amount-surface` has no value until an app sets one. App CSS that reads it needs
  `var(--amount-surface, var(--au-surface-hero))`. An app that sets it keeps its colour
  everywhere, inside a nested brand or mode scope too.
- Decide: a flat box that should keep the well says it is a card with
  `--au-field-hero-ground: var(--au-surface-hero)`. To keep the well everywhere:
  `[data-aurora-brand], [data-theme] { --amount-surface: var(--au-surface-hero); }`.
- Check: a form with a hero amount on the page's own ground, in Light and Dark.

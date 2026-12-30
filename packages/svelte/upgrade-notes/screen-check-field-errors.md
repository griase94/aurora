# `check-screen` finds a field that never says it is wrong

- `check-screen` has a new rule at level `review`, `group-invalid`: a `FieldGroup` with an `error` whose control never gets `invalid`. The error shows, but a screen reader does not say that the field is invalid. `part-restyled` now also finds the inside of Aurora's `Table` painted by its elements, such as `:global(thead th)` or `[&_th]:bg-…`.
- Find: `pnpm exec aurora-skills check-screen src`.
- Do: take `invalid` beside `describedBy` in the `children` snippet and hand it to the control. A look that no setting of a part gives is a choice for a person: go without it, or report it as a gap. Paint that was there before stays until they decide.
- Check: `check-screen` names no place you have not repaired, waived with a reason, or put to the person. The level `review` never fails a run.

```json aurora-entry
{ "skills": true }
```

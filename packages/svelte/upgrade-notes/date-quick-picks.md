# DateField's quick picks stand in the field's own line

- The picks of `quick` moved from a row of their own into the line the field reserves under
  its frame, so a form with a date is about one row shorter. Beside a `hint` and after a
  problem they still have their own row.
- Find: `grep -rnE "quick(=|\b)" src --include="*.svelte" | grep DateField`, and in tests and
  styles `grep -rn "field-after" src tests e2e`: the picks are now found by
  `[data-slot="date-field-quick"]` or the button's name. The `date-field-quick-heute` test ids
  are unchanged.
- Decide: another place is `quickAt` per field or `dateQuickAt` on `AuroraRoot` for the whole
  app (`line`, `inside`, `label`, `calendar`).
- Do: an app with a complete message pack of its own adds `quickGroup` (the row's name for a
  screen reader). Its `quickLabel` also receives `"tomorrow"` now, so a two-way
  `key === "today" ? … : …` would call tomorrow yesterday. Find: `grep -rn "quickLabel" src`.
- Check: a pick outside `min`, `max` or `years` is no longer drawn; a test that pressed one to
  see the refusal types the date instead. A stored server-side snapshot of a form with a smart
  field changes, because the server sends the reserved line without a hint too.

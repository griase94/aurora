# A stored value is not questioned with `seededCheck={false}`

- With `seededCheck` off, a smart field says nothing about the value it opened with: not the
  check, and now not a question either ("Unknown ending … Is it right?", "Did you mean …?").
  Both come back with the person's own edit. A value that cannot be sent is a problem as before.
- `DateField` has `seededCheck` off by default, so a stored date is no longer asked about either.
- With `seededCheck` on, the default of every other field, nothing changes.
- Do: in a form that edits a stored record, set `seededCheck={false}` on `EmailField`,
  `IbanField` and `PostcodeCity`.
- Check: an edit form with an address whose ending the field does not know.

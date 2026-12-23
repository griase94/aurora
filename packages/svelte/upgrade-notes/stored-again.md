# A stored value the page puts back is stored again

- With `seededCheck` off (the default of `DateField`), a field whose value the page resets after an edit,
  for example on "Discard changes", says nothing about it again: no check, and an `IbanField` shows its
  hint. Before, the check of the person's own value stayed on the stored one.
- `IbanField` with `seededCheck` off now confirms an autofilled IBAN in its line too, as its check
  already did: an autofill is the person's.
- With `seededCheck` on, the check stays as it was; a value the page puts back is no longer read out as
  confirmed. There is no value that keeps the old behaviour: it contradicted the prop.
- Do: nothing.
- Check: an edit form with a stored date, after "Discard changes".

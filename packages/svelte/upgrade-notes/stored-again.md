# A stored value the page puts back is stored again

- With `seededCheck` off (the default of `DateField`), a field whose value the page resets after an edit,
  for example on "Discard changes", says nothing about it again: no check, and an `IbanField` shows its
  hint. Before, the check of the person's own value stayed on the stored one.
- `IbanField` with `seededCheck` off now confirms an autofilled IBAN in its line too, as its check
  already did: an autofill is the person's.
- With `seededCheck` on, the check stays as it was; a value the page puts back is no longer read out as
  confirmed, nor is a town that a postcode put back brings along. There is no value that keeps the old
  behaviour: it contradicted the prop.
- A date someone typed keeps its check, or its question, when the page changes its language.
- Find: `grep -rnE "seededCheck|<DateField" src`, the ones whose value the page sets again.
- Do: nothing.
- Check: an edit form with a stored date, after "Discard changes".

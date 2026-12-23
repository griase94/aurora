# A stored IBAN never holds a form while its country list loads

- `IbanField` loads the list of countries after the page. Until it was there every IBAN counted as
  half typed, so a form saved in that moment was held by a value nobody had touched, and a page
  that could not load the list (offline, or older than the last deploy) could not be sent at all.
  Now the checksum and your `countries` decide in that time: an IBAN that passes both can be sent,
  any other is held.
- The field says nothing until the list is there, as before. A country's own length is checked once
  it is, so keep the check on the server.
- `onstate` reports `valid` for such an IBAN before the list is there, without `parsed`, and a
  button with `chargeFor` is full for it.
- Do: nothing. A test that waited for the list before it pressed Save can stop waiting.

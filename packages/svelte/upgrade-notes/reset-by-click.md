# RadioGroup and Switch go back to their first value when someone clicks Reset

A click on `<button type="reset">` left a RadioGroup without an answer and a Switch off, whatever
they started with; only a script's `form.reset()` brought the first value back. Now both do, and
RadioGroup, Switch and Combobox leave a reset alone that a listener cancelled.

- Find: `grep -rnE 'type="reset"|\.reset\(\)' src`.
- Decide/Do: a workaround that writes the value again after a reset can go. The value is written in
  a timer after the event: code or a test that reads it right after `form.reset()` waits for
  `await new Promise((r) => setTimeout(r))`. A reset listener that takes away the object the value
  is bound to (`bind:value={draft.plan}` with `draft = null`) binds to a value of its own instead.
- Check: change the answer, click Reset, and submit.

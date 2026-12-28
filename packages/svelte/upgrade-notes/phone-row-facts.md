# On a phone, the status stands on the last line of the facts

- In a row between 20 and 30rem wide with `phoneLayout="compact"` (the default) the status shares the last line of the facts, at the edge under the amount. Facts on two lines used to send it to a third line of its own, so such a row is about 20 px shorter now. Where it does not fit beside the last fact it takes its own line, as before.
- The facts are laid out as single parts, as with `"status-first"`: bare text between elements of one `meta` breaks at the elements. Put what belongs together into one element. A row with two pills before the amount keeps the facts in one box.
- A row whose markup is your own (`data-slot="entity-row-grid"` with `data-phone-layout="compact"`) gets the same.

```json aurora-entry
{
  "changes": [
    {
      "components": ["entity-row", "styles"],
      "look": "changed",
      "was": "On a phone, facts on two lines sent the status to a third line of its own.",
      "now": "The status stands at the end of the facts' last line where it fits.",
      "keep": {
        "none": "defect",
        "why": "The row was a line taller than its facts and its status need, and taller than the regular layout."
      },
      "story": "components-data-display-entityrow--phone-status-first",
      "design": ["lists"]
    }
  ]
}
```

# A link of the ErrorSummary opens the closed `<details>` around its field

- Before, a link to a field inside a closed `<details>` did nothing. Now it opens every closed one
  around the field, then moves focus there.
- Find: `grep -rn "onjump" src`, the handlers that open a `<details>` themselves.
- Do: drop such a handler if opening was all it did.
- Check: send a form with an error in a closed part, and press its link in the summary.

```json aurora-entry
{
  "changes": [
    {
      "components": ["_shared", "field-messages"],
      "look": "same",
      "why": "Only where the jump of a link leads changed; the summary draws what it drew."
    }
  ]
}
```

# Stepper and Delta: short words stay whole

- A step's description and status, and the period behind a Delta, hyphenate words from 14 letters on, a
  step's label from ten. Before, "anything" could end a line as "any-".
- Find: `grep -rnE "<(Stepper|Delta)" src`.
- Do: nothing.
- Check: a step with a description at 390px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["stepper", "delta"],
      "look": "same",
      "why": "Only where a line ends inside a short word."
    }
  ]
}
```

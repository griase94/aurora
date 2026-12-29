# Stepper and Delta: short words stay whole

- A step's description and status, and the period behind a Delta, hyphenate words from 14 letters on, a
  step's label from ten. Before, "anything" could end a line as "any-". Safari counts the letters on
  each side of the hyphen instead: six, in a label five.
- With `orientation="horizontal"` a word wider than its column breaks there instead of running into the
  next step. In a container up to 36rem its short words may part too, at a syllable.
- Find: `grep -rnE "<(Stepper|Delta)" src`.
- Do: nothing.
- Check: a step with a description at 390px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["stepper", "delta"],
      "look": "changed",
      "was": "A line could end inside a short word (\"any-\", \"thing\").",
      "now": "Words under 14 letters, in a step's label under ten, stay whole, so a line may end one word earlier.",
      "keep": {
        "none": "defect",
        "why": "The earlier look is a short word cut in two."
      },
      "story": "components-status-identity-stepper--long-labels"
    }
  ]
}
```

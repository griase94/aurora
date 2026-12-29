# Stepper and Delta hyphenate long words only, except in a narrow fixed row of steps

- A step's description and status, and the period behind a Delta, hyphenate words from 14 letters on, a
  step's label from ten. Before, "anything" could end a line as "any-". Safari counts the letters on
  each side of the hyphen instead: six, in a label five.
- The exception is a Stepper with `orientation="horizontal"`. In a container up to 36rem its short words
  may part too, at a syllable. A word wider than its column breaks there instead of running into the next
  step; with many steps the column can be too narrow for a syllable and its hyphen, and then a short word
  is cut without one. `orientation="auto"`, the default, stands upright there and keeps them whole.
- Find: `grep -rnE "<(Stepper|Delta)" src`.
- Do: nothing.
- Check: a step with a description at 390px, and a Stepper fixed to `horizontal` with many steps.

```json aurora-entry
{
  "changes": [
    {
      "components": ["stepper", "delta"],
      "look": "changed",
      "was": "A line could end inside a short word (\"any-\", \"thing\").",
      "now": "Words under 14 letters, in a step's label under ten, stay whole, so a line may end one word earlier. In a Stepper fixed to horizontal whose columns are narrow, short words can still part.",
      "keep": {
        "none": "defect",
        "why": "The earlier look is a short word cut in two."
      },
      "story": "components-status-identity-stepper--long-labels"
    }
  ]
}
```

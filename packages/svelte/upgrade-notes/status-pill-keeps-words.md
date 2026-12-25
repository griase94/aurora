# A status pill in a squeezed column keeps its words whole

- StatusPill: in a table column with little room the label broke letter by letter ("Onboarding" ran down
  ten lines). The column keeps the longest word again. A word longer than its box still breaks inside the pill.
- A status that wraps at `size="md"` has 3px more room above and below its lines, a ProblemFlag 1px, and at
  `size="sm"` half a pixel.
- One line is centred by the pill's own padding. A status pill with a `py-*`, `h-*` or `min-h-*` of your own
  can stand off centre: take the class out.
- Find: `grep -rnE "<(StatusPill|Badge)" src`.
- Do: nothing. Take out a `min-width` you set round a status pill for this.
- Check: a table with a status column at 390px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["status-pill", "ProblemFlag"],
      "look": "changed",
      "was": "In a squeezed table column a status broke letter by letter.",
      "now": "The column is as wide as its longest word, and a wrapped md status has 3px more room above and below.",
      "keep": {
        "none": "defect",
        "why": "The words could not be read."
      },
      "story": "components-data-display-table--narrow"
    }
  ]
}
```

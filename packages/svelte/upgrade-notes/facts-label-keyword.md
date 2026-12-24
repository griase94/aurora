# A facts label width may be a keyword again

- `FactsTable` with `labelWidth="max-content"` (or `auto`), or with `--facts-lbl` set to such a keyword, keeps
  label and value side by side in a card between 15 and 20rem wide. Before, each value there fell onto a line of
  its own. The rows of a `FactsRow` had the same fault.
- A length or a percentage works as before.
- Find: `grep -rnE "labelWidth=|--facts-lbl" src`.
- Do: nothing; take out a workaround that set a length only for narrow cards.
- Check: such a table at 320 and 390 px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["facts-table"],
      "look": "changed",
      "was": "In a card between 15 and 20rem wide, with a keyword as the label's width, each value stood on a line of its own under its label.",
      "now": "The value stands beside its label, on the ruler at the end of the row.",
      "keep": {
        "none": "defect",
        "why": "The row lost its two columns, because the browser dropped its column list."
      },
      "story": "components-data-display-factstable--label-width",
      "design": ["lists"]
    }
  ]
}
```

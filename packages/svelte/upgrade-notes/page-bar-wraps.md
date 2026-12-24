# The page size under a list steps below the range on a small phone

- `ListContinuation` with pages and a page size: where the range ("151–200 of 1,482") and the
  page size do not fit side by side, the page size takes the line below. Before, the end of the
  range printed over "Per page", at 320 px with four-digit totals. Where both fit, nothing
  changes.
- Check by eye at 320 px: the end of a list with more than a thousand records.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-query"],
      "look": "changed",
      "was": "On a 320 px phone the range of a long list printed over the words \"Per page\" beside it.",
      "now": "The page size takes a line of its own under the range where the two do not fit side by side.",
      "keep": { "none": "defect", "why": "Two texts printed over each other." },
      "story": "components-data-display-list-query-listcontinuation--forms",
      "design": ["lists"]
    }
  ]
}
```

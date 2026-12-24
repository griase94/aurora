# The filter sheet stays open while a field refuses its amount

- `FilterSheet`: while a field refuses its amount or its date, the apply button does not close the
  sheet and an entity facet does not open. The refused field gets the focus with its message. Before,
  the list was filtered without that amount and the message was gone.
- An amount or a date still being typed is read when the button is pressed, also where the press
  leaves the focus in the field, as phones do.
- The button names no number ("Show") while a field is refused or still being typed in: the count
  belonged to the filter without that text.
- Reset is enabled as soon as an amount or a date was typed, and clears a refused text too.
- Find: `grep -rnE "FilterSheet|list-query-sheet-(apply|reset)" src tests`.
- Do: nothing in the app. A test that applies the sheet with text a field refuses corrects it first;
  one that reads the count after typing leaves the field first.
- Check: type "abc" as an amount in the sheet on a phone and press the button; the sheet stays.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-query"],
      "look": "changed",
      "was": "The filter sheet's button named a count while an amount or a date in it was refused or still being typed.",
      "now": "The button reads \"Show\" without a number until the field is read. Everything else looks the same.",
      "keep": {
        "none": "defect",
        "why": "The number counted the filter without that text."
      },
      "story": "components-data-display-list-query-filtersheet--refused-amount",
      "design": ["lists"]
    }
  ]
}
```

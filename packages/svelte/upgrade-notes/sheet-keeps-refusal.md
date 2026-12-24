# The filter sheet stays open while a field refuses its amount

- `FilterSheet`: the apply button no longer closes the sheet over an amount or a date range that a field
  refuses. The sheet stays open and the refused field gets the focus with its message. Before, the
  list was filtered without that amount and the message went with the sheet.
- An amount still being typed is taken when the button is pressed, also where the press leaves the
  focus in the field, as phones do.
- Find: `grep -rnE "FilterSheet|list-query-sheet-apply" src tests`.
- Do: nothing in the app. A test that applies the sheet with text a field refuses corrects it first.
- Check: type "abc" as an amount in the sheet on a phone and press the button; the sheet stays.

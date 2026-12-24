# The calendar hangs on the field, not on its button

- `DateField`, `DatePicker`: the open calendar stands 8 px under the field's frame. In the large size (`size="hero"`) it hung on the small
  calendar button inside the frame and lay over the field's lower edge.
- In a field narrower than the calendar it takes the field's other edge where it would leave the row it stands in, so beside an amount it no
  longer covers the next card.
- Enter and Space on the calendar button open what a press opens. On a phone with a keyboard they opened the small calendar
  instead of the sheet.
- Check: a date beside an amount on a wide screen, a date in the last column of a grid.

```json aurora-entry
{
  "changes": [
    {
      "components": ["date-field"],
      "look": "changed",
      "was": "The calendar of a large date lay over the field's lower edge and could cover the card beside it.",
      "now": "It hangs under the field's frame and stays in the row the field stands in.",
      "keep": {
        "none": "defect",
        "why": "A calendar over the edge of the field it belongs to reads as a fault."
      },
      "design": ["fields", "overlays"]
    }
  ]
}
```

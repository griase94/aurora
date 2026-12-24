# The calendar hangs on the field, not on its button

- `DateField`, `DatePicker`: the open calendar stands 8 px under the field's frame. In the large size (`size="hero"`) it hung on the small
  calendar button inside the frame and lay over the field's lower edge.
- In a field narrower than the calendar it takes the field's other edge where it would leave the row it stands in, so beside an amount it no
  longer covers the next card.
- Enter and Space on the calendar button open what a press opens. On a phone with a keyboard they opened the small calendar
  instead of the sheet.
- On a phone the calendar's sheet is up to 28 px lower, more on one with a home bar: "Clear" and the quick picks were half cut off
  where the browser shows its bars.
- Under a finger the calendar button of a large date (`size="hero"`) has the darker ink of every other date's, from the first paint on.
- Check: a date on a phone in a browser with its bars showing, a date beside an amount on a wide screen, a date in the last column of a grid.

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
    },
    {
      "components": ["date-field"],
      "look": "changed",
      "was": "The calendar's sheet on a phone had a second gap under its title and a second one at its bottom, and its last row was cut off in a browser with its bars showing.",
      "now": "It has one of each, and the last row shows.",
      "keep": {
        "none": "defect",
        "why": "A row of buttons cut in half reads as a fault."
      },
      "design": ["fields", "overlays"]
    },
    {
      "components": ["date-field"],
      "look": "changed",
      "was": "Under a finger the calendar button of a large date was lighter than that of any other date.",
      "now": "All of them have the darker ink.",
      "keep": {
        "manual": "In a stylesheet of the app, outside its layers: @media (pointer: coarse) { :is([data-variant=\"hero\"], [data-hero-shell]) [data-testid=\"date-field-trigger\"]:enabled { color: var(--ink-500); } }"
      },
      "design": ["fields"]
    }
  ]
}
```

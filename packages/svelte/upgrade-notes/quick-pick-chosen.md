# The chosen quick pick of a date is a step deeper than its neighbours

- Under a `DateField` and in its calendar (and a `DatePicker`'s) the day that is set ("Today") was marked by the brand's tint. The picks beside
  it have a grey ground of their own, so in a brand with a grey or a very quiet primary the chosen one was the paler of
  the two. Now its ground is twice as deep as theirs, in the brand's ink, and its word is semibold. Every pick keeps the
  room of its bolder word, so nothing moves.
- The entry in the foot of a `PeriodPicker` that means every period and is on ("All periods") has the same look.
- `quickAt="label"` looks as it did: words with a line under them.
- Check: a date field with `quick` and today's date, in Light and Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["date-field"],
      "look": "changed",
      "was": "The chosen quick pick under a date had the brand's tint, in a grey brand paler than the picks beside it.",
      "now": "Its ground is a step deeper than theirs, in the brand's ink, and its word is semibold.",
      "why": "In a grey brand nobody could see which day was set.",
      "keep": {
        "css": [
          "@media (forced-colors: none) { .date-quick:not([data-look=\"label\"]) .date-quick-pick[aria-pressed=\"true\"]:enabled .date-quick-cap.date-quick-cap.date-quick-cap { background: var(--au-selected-tint); color: var(--au-selected-text); font-weight: 500; } }",
          ".date-quick .date-quick-pick .date-quick-cap::after { content: none; }"
        ]
      },
      "design": ["fields", "colour"]
    },
    {
      "components": ["date-field", "period-picker", "_shared"],
      "look": "changed",
      "was": "The chosen quick pick in the calendar of a date, and the entry for every period when it is on, had the brand's tint.",
      "now": "Its ground is a step deeper than its neighbour's, in the brand's ink, and its word is semibold.",
      "keep": {
        "manual": "In a stylesheet of the app, outside its layers: @media (forced-colors: none) { [data-slot=\"date-calendar-quick\"][aria-pressed=\"true\"], :is([data-slot=\"period-picker-all\"], [data-slot=\"period-picker-current\"])[aria-current=\"true\"] { background-color: var(--au-selected-tint); color: var(--au-selected-text); font-weight: 500; } } :is([data-slot=\"date-calendar-quick\"], [data-slot=\"period-picker-all\"], [data-slot=\"period-picker-current\"])::after { content: none; }",
        "find": "\\b(DateField|DatePicker|PeriodPicker)\\b"
      }
    }
  ]
}
```

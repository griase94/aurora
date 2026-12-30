# DateRangeField: a period of days, from and to

- New: `DateRangeField` (`@aurora/svelte/date-range-field`) for two days that make one period (a
  stay, an absence, an export). The end cannot lie before the start, each calendar opens where the
  other day lies and shows the days between, and `presets` offers ready periods. Two `DateField`s
  side by side keep working.
- Find: `grep -rln "<DateField" src --include="*.svelte"`, and look for pairs with a check of
  "to before from" written by hand.
- Do: replace the pair. `bind:value` holds `{ from, to }`, ISO, each `""` for none; `fromName` and
  `toName` are the names the two fields post under. The two labels come with it, so no `FieldGroup`
  goes around it.
- Two dates side by side with `size="pair"`, read-only on a phone, show their year now; it was cut there.
- `readDateRangeForm` reads an end typed without its year (a page without JavaScript posts the text) as the first such day
  on or after the start: from a day in late December to `3.1.` is a period over the new year. Where that is more than half a
  year on, the day of the start's own year counts and the order is refused. It read each text by itself, from today.
- A calendar that opens in a year outside its `years` has that year in its list too; the list named another one.
- Check: the action on the server still tests the order of the two days.

```json aurora-entry
{
  "changes": [
    {
      "components": ["engines"],
      "look": "same",
      "why": "`readDateRangeForm` reads an end without its year from the start, as the new field does; nothing is drawn."
    },
    {
      "components": ["date-field"],
      "look": "changed",
      "was": "In half a phone's column a read-only date (`size=\"pair\"`) was cut before its lock.",
      "now": "It shows whole: the lock takes no more room than the calendar did.",
      "keep": {
        "none": "defect",
        "why": "A date without its year says something else."
      },
      "design": ["forms"]
    }
  ]
}
```

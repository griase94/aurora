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
- Check: the action on the server still tests the order of the two days.

```json aurora-entry
{
  "changes": [
    {
      "components": ["date-field"],
      "look": "same",
      "why": "The calendar marks a period only inside a DateRangeField; a DateField by itself has the same markup and classes."
    }
  ]
}
```

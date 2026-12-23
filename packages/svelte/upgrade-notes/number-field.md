# NumberField takes over `<Input type="number">`

- New: `NumberField` (`@aurora/svelte/number-field`) for a quantity, a rate, a percentage or a
  number of days, and `@aurora/svelte/number` with the same reading rules for a form action.
  `Input type="number"` keeps working.
- Find: `grep -rnE 'type="number"' src --include="*.svelte"`.
- Do: replace a field a person types a number into. `bind:value` is `number | null` in both.
  The value changes when the entry is finished, not on every key: move a live total that listened
  to `oninput` to `onValueChange`, and a save to `onCommit`. `step` is also the grid a value stands
  on, so leave it out where any fraction is allowed. An amount of money is `MoneyField`.
- Check: the form posts the plain number (`1234.5`). A form that also works without JavaScript
  posts the text as typed: read it with `parseNumber(text, locale)`.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "smart-field"
      ],
      "look": "same",
      "why": "The sentence about characters that a paste lost moved to a file of its own, word for word."
    },
    {
      "components": [
        "engines"
      ],
      "look": "same",
      "why": "The number engine is new; what was there draws nothing."
    }
  ]
}
```

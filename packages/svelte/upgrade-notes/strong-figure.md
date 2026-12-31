# An amount and a date that stand out at the height of every other field

- MoneyField, AmountField and DateField take `size="strong"`: the frame, height and padding of the
  plain field, the figure at 18px and weight 600; in a field under 12rem it keeps the plain size and is
  firmer only. The large pair (`size="hero"`) and the plain sizes
  look as they did.
- Find: `grep -rnE -A12 "<(MoneyField|AmountField|DateField)" src | grep 'size="hero"'`, and every
  `<AmountField` without a `size`, which is the large one: `grep -rn -A12 "<AmountField" src`.
- Decide: a step with little else keeps the large pair. In a form where the amount and the date stand
  among other fields, set `size="strong"` on both, so the rows have one height.
- Check: `strong` is drawn in ink, without the colour and the sign of the direction. Where the sign was
  the only place that says whether money comes or goes, say it in the label or the heading.

```json aurora-entry
{
  "changes": [
    {
      "components": ["money-field", "date-field", "hero-field", "smart-field"],
      "look": "same",
      "why": "A size is added; no size an app has set today changes."
    }
  ]
}
```

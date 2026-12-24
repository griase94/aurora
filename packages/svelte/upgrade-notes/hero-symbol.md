# A large amount writes its symbol where the language does

- `AmountField` and `MoneyField size="hero"`: where the locale writes the symbol first (`€1,250.00`, `£12.50`) it stands
  before the figure, on its line and in its size. It stood behind the figure in every locale, so one screen showed both
  "1,250.00 €" and "€1,250.00". In German as written in Germany (`de-DE`) nothing changes; `de-AT` and `de-CH` write the
  symbol first.
  - `currencyPlace="edge"` on a `MoneyField` keeps the symbol at the trailing edge; `AmountField` has no such value.
- `AmountField` takes `readonly`, as `MoneyField` and `DateField` do: a locked entry shows its amount like its date.
- A locale that writes the minus before the symbol (`-€42.50`) shows it between the two in a field, at every size.
- Check: an entry form in English, in `de-AT` and `de-CH`.

```json aurora-entry
{
  "changes": [
    {
      "components": ["money-field", "hero-field"],
      "look": "changed",
      "was": "A large amount had its symbol behind the figure in every locale.",
      "now": "It has it on the side the locale writes it, as an amount of the default size.",
      "keep": {
        "manual": "On a MoneyField size=\"hero\", currencyPlace=\"edge\" keeps the symbol at the trailing edge. An AmountField has no value for it: one screen wrote the same amount in two ways, which was a fault."
      },
      "design": ["fields"]
    }
  ]
}
```

# A large amount writes its symbol where the language does

- `AmountField` and `MoneyField size="hero"`: where the locale writes the symbol first (`€1,250.00`, `£12.50`) it stands
  before the figure, on its line and in its size. It stood behind the figure in every locale, so one screen showed both
  "1,250.00 €" and "€1,250.00". In German nothing changes.
  - `MoneyField currencyPlace="edge"` keeps the symbol at the trailing edge.
- `AmountField` takes `readonly`, as `MoneyField` and `DateField` do: a locked entry shows its amount like its date.
- Check: an entry form in English.

```json aurora-entry
{
  "changes": [
    {
      "components": ["money-field", "hero-field"],
      "look": "changed",
      "was": "A large amount had its symbol behind the figure in every locale.",
      "now": "It has it where the locale writes it, as every other amount.",
      "keep": {
        "none": "defect",
        "why": "One screen wrote the same amount in two ways."
      },
      "design": ["fields"]
    }
  ]
}
```

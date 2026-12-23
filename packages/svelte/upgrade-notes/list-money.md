# Lists write money in the app's locale and currency

- The sum in `ResultLine`, the sum of the selected rows in `ListHead` and the fields of a
  `money-range` facet printed German euros in every app. They now follow AuroraContext, as the
  filter chips and `Money` do. The facet's fields read the locale's own marks (`1,250.50` in
  English), and refuse an amount that could mean two (`1.250` in English).
- An app that never set `currency` loses its euro sign in these three places and sees plain
  numbers. Without a `locale` the marks are English (`1,250.50`).
- A euro app sets `currency: "EUR"` in `provideAurora` (or on `AuroraRoot`), and
  `locale: "de-DE"` for German marks. With both it sees no difference.
- The search field's own amount matching still reads German and plain decimals only.
- Find: `grep -rnE "provideAurora|<AuroraRoot" src`.
- Check: a list with a sum, a selection with a sum, and a money filter.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "list-query",
        "list-toolbar"
      ],
      "look": "changed",
      "was": "The sum of a result, the sum of a selection and the fields of a money filter showed German euros in every app.",
      "now": "They show the app's currency and the marks of its locale; without a currency, plain numbers.",
      "keep": {
        "manual": "Set `currency: \"EUR\"` and `locale: \"de-DE\"` in `provideAurora` or on `AuroraRoot`: the three places then look as before, and so do all other amounts of the app."
      },
      "design": [
        "lists"
      ]
    }
  ]
}
```

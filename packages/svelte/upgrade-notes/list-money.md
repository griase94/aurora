# Lists write money in the app's locale and currency

- The sum in `ResultLine`, the sum of the selected rows in `ListHead` and the fields of a
  `money-range` facet printed German euros in every app. They now follow AuroraContext, as the
  filter chips and `Money` do. The facet's fields read the locale's own marks (`1,250.50` in
  English), and refuse an amount that could mean two (`1.250` in English).
- An app that sets `locale: "de-DE"` and `currency: "EUR"` sees no difference. One that sets no
  currency now sees plain numbers in these places.
- Find: `grep -rnE "provideAurora|<AuroraRoot" src`.
- Do: pass `currency` (and `locale`) there if amounts should carry a symbol.
- Check: a list with a sum, a selection with a sum, and a money filter.

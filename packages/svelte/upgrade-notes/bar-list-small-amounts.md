# BarList: an amount too small to draw is a dot

- A bar is at least 3px long, so that the smallest amount is seen. Where that is more than its true
  length, the bar is lower as well now, down to a dot of 3px. Before, it looked like the bar of an
  amount many times as large. Bars that are drawn at their true length are the same, and so is every bar
  of size `sm`.
- Find: `grep -rnE "BarList|bar-list" src tests`: the tag, a wrapper of your own, styles and tests.
- Do: nothing. Texts, roles and `data-*` attributes are the same.
- Check: a list with an amount whose bar would be under 3px, such as a thousandth of the largest.

```json aurora-entry
{
  "changes": [
    {
      "components": ["bar-list"],
      "look": "changed",
      "was": "A bar at its least length was as high as every other, whatever its amount.",
      "now": "A bar longer than its amount allows is lower too, down to a dot of 3px; size sm stays as it was.",
      "keep": {
        "css": "[data-slot=\"bar-list\"] [data-slot=\"bar-list-fill\"][data-side] { block-size: auto; }"
      },
      "story": "components-data-display-barlist--edges"
    }
  ]
}
```

# StickyActionBar lays out its buttons, and PageShell's folded navigation is no wider than a list

- `StickyActionBar` takes its buttons as `actions`, and what stands beside them, a count or a short status,
  as children. The bar's own width decides: below 34rem the buttons fill the line, from there on each is as
  wide as its words and they stand at the end. A bar without `actions` looks as it did.
- `PageShell`: between 34rem and 56rem of the page the button that opens the local navigation, and the open
  navigation, are at most 20rem wide. Before, they were as wide as the page. On a phone nothing changes.
- Find: `grep -rn -A8 "<StickyActionBar" src`. Look for `w-full`, `flex-1`, `max-md:grow` on a button in a bar, and for
  a wrapper that only lines the buttons up.
- Do: where the bar is seen on a tablet, give the buttons in `actions` without a width of their own, and drop
  the wrapper. Keep an arrangement of your own, such as a grid of equal buttons or a form around them.
- Check: a page with a bar and a page with a local navigation at 390, 744 and 1024 px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["page-shell", "_shared"],
      "look": "changed",
      "was": "Between 34rem and 56rem the folded local navigation was as wide as the page.",
      "now": "It is at most 20rem wide.",
      "keep": {
        "css": "[data-slot=\"page-shell-nav-area\"] { max-inline-size: none; }"
      },
      "story": "components-page-frames-pageshell--states",
      "design": ["layout"]
    },
    {
      "components": ["sticky-action-bar"],
      "look": "same",
      "why": "The arrangement comes with the new `actions`; a bar without it is drawn as before."
    }
  ]
}
```

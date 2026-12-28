# StickyActionBar lays out its buttons, and two parts of the frame suit a tablet

- `StickyActionBar` takes its buttons as `actions`, and what stands beside them, a count or a short status,
  as children. The width the bar has for them decides: below 34rem the buttons fill the line, from there on each is as
  wide as its words and they stand at the end. A bar without `actions` looks as it did.
- `PageShell`: between 34rem and 56rem of the page the button that opens the local navigation, and the open
  navigation, are at most 20rem wide, or `--au-page-nav-width` where that is more. Before, they were as wide as the page. On a phone nothing changes.
- `AppShell` with `navigation="top"` and `frame="sheet"`: where the links stand in a strip under the bar, from 40rem to
  56rem, the mark of the current link keeps 8px from the sheet. Before, it was 2px, and on a touch screen nothing.
- Find: `grep -rn -A8 "<StickyActionBar" src`. Look for `w-full`, `flex-1`, `max-md:grow` on a button in a bar, and for
  a wrapper that only lines the buttons up.
- Do: where the bar is seen on a tablet, give the buttons in `actions` without a width of their own, and drop
  the wrapper. In a flex row give the bar room, such as `class="flex-1"`. Keep an arrangement of your own, such as a grid of equal buttons or a form around them.
- Check: a page with a bar and a page with a local navigation at 390, 744 and 1024 px; links in the top bar at 744 px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["page-shell", "_shared"],
      "look": "changed",
      "was": "Between 34rem and 56rem the folded local navigation was as wide as the page.",
      "now": "It is at most 20rem wide.",
      "keep": {
        "css": "[data-slot=\"page-shell-nav-area\"][data-slot] { max-inline-size: none; }"
      },
      "story": "components-page-frames-pageshell--states",
      "design": ["layout"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "With the links in a strip under the top bar the current link's mark stood 2px above the sheet, on a touch screen right on it.",
      "now": "It keeps 8px from it.",
      "keep": {
        "css": "[data-slot=\"app-shell\"][data-frame=\"sheet\"] [data-slot=\"app-shell-top-nav\"][data-slot][data-form=\"strip\"] { padding-block-end: 0; }"
      },
      "story": "components-page-frames-appshell--top-navigation",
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

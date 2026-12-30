# A chosen filter pill can be marked quietly

- New look axis `data-aurora-chosen`: `solid` (the default) is the brand's fill with its glow, as
  before; `tint` is the chosen tint with brand ink and a ring; `custom` sets `--au-chosen-fill` and
  `--au-chosen-ring` itself. It reaches FilterChips, TogglePill and a set filter trigger (tone `a` in
  both looks, tone `b` under `tint`).
- The look you have stays with nothing set, and a brand that sets `--au-pill-fill-on` or
  `--au-glow-brand` goes on as before. The fill and the glow now lie on a layer inside the pill
  (`::before`), so a rule or a class of an app that paints over a chosen pill has to reach that
  layer: `before:bg-none`, or `::before` in the selector. Find:
  `grep -rnE -A6 "<(FilterChips|TogglePill|FacetTrigger)\b|filter-chip|facet-trigger|pill-fill-on" src tests | grep -E "bg-|background|shadow"`.
- Every pill now stacks as a layer of its own. An app's sticky bar that pills scroll under needs a
  `z-index`, if it has none. Find: `grep -rnE -A6 "\bsticky\b" src`.
- Tests: `grep -rnE -A6 "getComputedStyle|toHaveCSS" src tests | grep -iE "background-?image|box-?shadow|color"`.
  The image and the glow of a chosen pill are read from the layer now, `getComputedStyle(pill, "::before")`;
  the pill itself has neither, so a test that expects them absent passes in any state. The
  label's colour is the same, but a browser writes it as `color(srgb 1 1 1)`, no longer
  `rgb(255, 255, 255)`. Roles, names and `aria-checked` are as before.
- In forced colours a set filter trigger of tone `a` is Highlight with HighlightText now, as a chosen pill is; it kept its
  gradient there.
- Decide: where several filters are on at once, or a chosen pill stands beside the page's primary
  button, look at `tint`. Set it for the whole app, on the root element. In a brand made with
  `createBrand` write the stylesheet again first: before that, its label can measure under 4.5:1.
- Check: a list with a chosen filter, with a count and with a count of zero, in Light and Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens", "pill-class", "list-query"],
      "look": "same",
      "why": "A chosen pill paints the same fill, glow and label by default, from a layer inside it and through roles that a new look axis moves."
    }
  ]
}
```

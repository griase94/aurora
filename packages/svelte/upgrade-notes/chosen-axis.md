# A chosen filter pill can be marked quietly

- New look axis `data-aurora-chosen`: `fill` (the default) is the brand's fill with its glow, as
  before; `tint` is the chosen tint with brand ink and a ring; `custom` sets `--au-chosen-fill` and
  `--au-chosen-ring` itself. It reaches FilterChips, TogglePill and a filter trigger in tone `a`.
- Nothing to do for the look you have. The fill now lies on a layer inside the pill (`::before`),
  so a rule of an app that paints over a chosen pill has to reach that layer.
  Find: `grep -rnE "pill-fill-on|filter-chip.*(background|box-shadow)" src`.
- Decide: where several filters are on at once, or a chosen pill stands beside the page's primary
  button, look at `tint`. Set it for the whole app, on the root element.
- Check: a list with a chosen filter, with a count and with a count of zero, in Light and Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens", "FilterChips", "toggle-pill", "list-query"],
      "look": "same",
      "why": "A chosen pill paints the same fill, glow and label by default, from a layer inside it and through roles that a new look axis moves."
    }
  ]
}
```

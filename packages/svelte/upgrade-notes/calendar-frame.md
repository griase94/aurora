# A DateField with `size="row"` takes the row height of its scope

- It takes `--au-control-h-row`, as every other control in a toolbar does, in both engines:
  32 px in a compact scope. It was 40 px from `md` whatever stood beside it, and 44 px below
  `md` also with a mouse; now it is 40 there and 44 under a finger.
- Find: `grep -rn "<DateField" src | grep 'size="row"'`.
- Check: a toolbar with one, on a phone and in a compact table. A height of your own that made
  up for the difference can go.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "date-field"
      ],
      "look": "changed",
      "was": "With `size=\"row\"` the field was 44 px below `md` and 40 px from there with a mouse, also in a compact scope.",
      "now": "It takes the row height of its scope.",
      "keep": {
        "css": [
          "@media (width < 48rem) { :is([data-slot=\"smart-shell\"], [data-component=\"date-field\"])[class*=\"--au-control-h-md:var(--au-control-h-row)\"]:not([data-control-scope=\"row\"] *) { --au-control-h-row: 2.75rem; } }",
          "@media (min-width: 48rem) { :is([data-slot=\"smart-shell\"], [data-component=\"date-field\"])[class*=\"--au-control-h-md:var(--au-control-h-row)\"] { --au-control-h-row: 2.5rem; } }",
          "@media (pointer: coarse) { :is([data-slot=\"smart-shell\"], [data-component=\"date-field\"])[class*=\"--au-control-h-md:var(--au-control-h-row)\"] { --au-control-h-row: 2.75rem; } }"
        ]
      },
      "design": [
        "fields"
      ]
    },
    {
      "components": [
        "date-field"
      ],
      "look": "changed",
      "was": "The calendar's month buttons, its month and year selects and Clear had a hairline, and the tip of a blocked day had the control corner and a lower shadow.",
      "now": "They wear the edge of a button or a field, the selects answer to hover, and the tip has the inner corner and a menu's shadow.",
      "keep": {
        "css": [
          "[data-testid=\"date-calendar\"] :is([data-calendar-prev-button], [data-calendar-next-button], [data-testid=\"date-calendar-clear\"]) { --au-button-edge: var(--au-edge-hairline); }",
          "[data-testid=\"date-calendar\"] :is([data-testid=\"date-calendar-month\"], [data-testid=\"date-calendar-year\"]) { --au-field-edge: var(--au-edge-hairline); --au-field-edge-hover: var(--au-edge-hairline); }",
          "[data-testid=\"date-calendar\"] [role=\"tooltip\"] { --au-radius-inner: var(--au-radius-control); --au-elev-3: var(--au-elev-2); }"
        ]
      },
      "design": [
        "fields",
        "edges"
      ]
    },
    {
      "components": [
        "date-field"
      ],
      "look": "changed",
      "was": "The calendar's month buttons did not move on a press.",
      "now": "They shrink to .96 while pressed.",
      "keep": {
        "manual": "The calendar opens outside the page's markup: in the app's own stylesheet set `--press-scale: 1` on `[data-calendar-prev-button]` and `[data-calendar-next-button]`, outside any layer."
      },
      "design": [
        "motion"
      ]
    },
    {
      "components": [
        "date-field"
      ],
      "look": "changed",
      "was": "In right-to-left text the calendar's arrows, chevrons and tips kept their left-to-right side, and a field narrowed by `--au-field-width` left its calendar button outside.",
      "now": "They mirror, and the button stays inside the field.",
      "keep": {
        "none": "defect",
        "why": "Arrows pointed the wrong way and the button left its field."
      },
      "design": [
        "fields"
      ]
    }
  ]
}
```

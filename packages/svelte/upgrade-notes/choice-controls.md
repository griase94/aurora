# Choice controls: a lighter mark, the box on the label's first line

- The empty mark of Checkbox, RadioGroup and OptionGrid is 1.5 px instead of 2 px, and a
  checkbox stands on the first line of its label instead of the middle. RadioGroup sets its own
  type: labels 15 px (`sm` 13, `xl` 18), the legend 13 px. OptionGrid's options wear the field's
  edge.
- Find: `grep -rn "<Checkbox" src` and look at the ones whose children are taller than a line
  (a card, a row of data). Where the middle is right: `labelClass="items-center"`.
- Decide: `data-aurora-edges="strong"` on the root or any part keeps 2 px (it also draws the
  fields' edges at full strength); `--au-edges-mark-width` in a `custom` scope sets another width.
  A standard-density screen draws 1.5 px as one pixel.
- Do: a Checkbox or CheckboxRow in a read-only Field can no longer be changed, and a CheckboxRow
  in a disabled Field is disabled. One that must stay active passes `readonly={false}` or
  `disabled={false}`. A read-only choice control no longer stops a form because it is required.
- Check: tests and styles that find a Checklist's rows by `div` use `.ck-item`; it is a `<ul>`
  with `<li>` rows now, and `data-testid` sits on the `<ul>`.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "checkbox",
        "radio-group",
        "option-grid",
        "list-query"
      ],
      "look": "changed",
      "was": "The edge of an empty box or circle was 2 px, 1 px on a disabled radio.",
      "now": "It is 1.5 px.",
      "keep": {
        "css": [
          ":root, [data-aurora-brand], [data-theme], [data-aurora-edges] { --au-edges-mark-width: 2px; }",
          "@media (forced-colors: none) { [data-slot=\"radio-group-item\"][data-disabled][data-state=\"unchecked\"] > [data-slot=\"radio-group-indicator\"] { border-width: 1px; } }"
        ]
      },
      "design": [
        "fields",
        "edges"
      ]
    },
    {
      "components": [
        "checkbox"
      ],
      "look": "changed",
      "was": "An empty checkbox kept its edge under the pointer.",
      "now": "Its edge gets darker.",
      "keep": {
        "css": [
          "[data-slot=\"checkbox-box\"][data-state=\"unchecked\"] { --au-ink-3: var(--au-control-edge); }"
        ]
      },
      "design": [
        "fields"
      ]
    },
    {
      "components": [
        "checkbox"
      ],
      "look": "changed",
      "was": "A checkbox stood in the middle of a label with several lines.",
      "now": "It stands on the first line.",
      "keep": {
        "manual": "Give each Checkbox whose label is taller than one line `labelClass=\"items-center\"`; one that already sets `items-start` needs nothing."
      },
      "design": [
        "fields"
      ]
    },
    {
      "components": [
        "checkbox"
      ],
      "look": "changed",
      "was": "A CheckboxRow had a 14 px label.",
      "now": "The label is 15 px.",
      "keep": {
        "css": [
          "[data-slot=\"checkbox-row-label\"] { font-size: 0.875rem; line-height: calc(1.25 / 0.875); }"
        ]
      },
      "design": [
        "fields",
        "type"
      ]
    },
    {
      "components": [
        "checkbox"
      ],
      "look": "changed",
      "was": "The box of a CheckboxRow stood in the middle of its label, and at the very top with a description, whose lines were 16 px high.",
      "now": "The box is centred on the label's first line, and the description's lines are 0.8 px higher.",
      "keep": {
        "manual": "Give a CheckboxRow without a description `class=\"[&_[data-slot=checkbox]]:items-center [&_[data-slot=checkbox]>span:first-child]:mt-0\"`, and one with a description `class=\"[&_[data-slot=checkbox]>span:first-child]:mt-0 [&_[data-slot=checkbox-row-description]]:text-xs\"`."
      },
      "design": [
        "fields"
      ]
    },
    {
      "components": [
        "list-query"
      ],
      "look": "changed",
      "was": "In a filter the box stood in the middle of an option with two lines.",
      "now": "It stands on the first line.",
      "keep": {
        "manual": "A filter also opens outside the page's markup: in the app's own stylesheet, outside any layer, set `align-items: center` on `li > [data-slot=\"checkbox\"]` of the filters and `margin-top: 0` on its first `span`."
      },
      "design": [
        "lists"
      ]
    },
    {
      "components": [
        "radio-group"
      ],
      "look": "changed",
      "was": "Labels and legend took the type of the text around them.",
      "now": "Labels are 15 px (`sm` 13, `xl` 18) and the legend is 13 px.",
      "keep": {
        "css": [
          "[data-slot=\"radio-group\"][data-size] :is([data-slot=\"radio-group-item\"], [data-slot=\"radio-group-legend\"]) { font-size: inherit; line-height: inherit; }"
        ]
      },
      "design": [
        "fields",
        "type"
      ]
    },
    {
      "components": [
        "option-grid"
      ],
      "look": "changed",
      "was": "An option had a hairline that hover did not change, and the chosen one took the brand's fill as its edge and the brand's tint.",
      "now": "It wears the field's edge with its hover step, and the chosen one the selection's edge and tint.",
      "keep": {
        "css": [
          "label:has(> [data-slot=\"option-radio\"]) { --au-field-edge: var(--au-edge-hairline); --au-field-edge-hover: var(--au-edge-hairline); --au-selected: var(--au-primary-fill); --au-selected-edge: var(--au-primary-fill); --au-selected-tint: var(--au-primary-tint); }"
        ]
      },
      "design": [
        "fields",
        "edges"
      ]
    },
    {
      "components": [
        "radio-group",
        "option-grid",
        "switch"
      ],
      "look": "changed",
      "was": "Hover took the tint from a chosen card and the red edge from an invalid choice, and forced colours painted page colours over some states.",
      "now": "Tint and red edge hold, and forced colours use the system's pairs.",
      "keep": {
        "none": "defect",
        "why": "A state lost its mark under the pointer or in forced colours."
      },
      "design": [
        "fields"
      ]
    },
    {
      "components": [
        "checklist"
      ],
      "look": "changed",
      "was": "In right-to-left text the chevron of a row's link pointed against the reading direction.",
      "now": "It mirrors.",
      "keep": {
        "none": "defect",
        "why": "The chevron pointed the wrong way; left-to-right pages look the same."
      },
      "design": [
        "lists"
      ]
    }
  ]
}
```

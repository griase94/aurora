# Sticky form footers put two buttons side by side, and the sign caption loses its dot

- What changed: a `<FormFooter sticky>` with a `secondary` and no `layout` now lays the two
  buttons side by side (`inline`) instead of stacked. In `inline`, on a narrow footer, the submit
  now grows into the rest of the line, also where `layout="inline"` was already set. `SignCaption`
  is now a plain sentence: no coloured dot, no bold word. An empty `ErrorSummary` no longer takes a
  row gap in a `gap` form, so the first field moves up there, and your `class` on it applies only
  while the summary shows. On a phone the submit of a sticky `FormFooter` without a `secondary` and with
  nothing missing stands 6 px lower, where it stands with a `secondary`; a footer in the flow is
  6 px shorter.
- Find: `grep -rn "<FormFooter\|<SignCaption\|<ErrorSummary" src`.
- Decide: to keep stacked buttons on a sticky footer, set `layout="stack"`. To keep the dot and the
  bold word, set `<SignCaption indicator="dot" …>`. Remove any spacing you added to make up for the
  empty summary's gap.
- Check: a sticky footer with your longest button labels on a phone 320 px wide, and the space
  above the first field of a form with an `ErrorSummary`.

```json aurora-entry
{
  "changes": [
    {
      "components": ["FormFooter"],
      "look": "changed",
      "was": "On a phone the two buttons of a sticky FormFooter stood under each other.",
      "now": "They stand side by side, and the submit takes the rest of the line.",
      "why": "Two stacked buttons pinned over a phone take too much of it.",
      "keep": {
        "prop": {
          "component": "FormFooter",
          "name": "layout",
          "value": "stack"
        }
      },
      "design": ["forms"]
    },
    {
      "components": ["FormFooter"],
      "look": "changed",
      "was": "With layout=\"inline\" on a narrow footer both buttons were as wide as their labels.",
      "now": "The submit grows into the rest of the line.",
      "keep": {
        "manual": "In a stylesheet of the app, outside its layers: [data-slot=\"form-footer-secondary\"] ~ button[type=\"submit\"] { flex-grow: 0; }"
      },
      "design": ["forms"]
    },
    {
      "components": ["FormFooter"],
      "look": "changed",
      "was": "A footer with nothing missing kept a 6px gap for the sentence it did not show.",
      "now": "The gap is there only with the sentence.",
      "keep": {
        "none": "defect",
        "why": "The room belonged to nothing on screen."
      },
      "design": ["forms"]
    },
    {
      "components": ["hero-field"],
      "look": "changed",
      "was": "The sign caption under an amount had a coloured dot and its kind in bold.",
      "now": "It is a plain sentence, like every other hint.",
      "keep": {
        "prop": {
          "component": "SignCaption",
          "name": "indicator",
          "value": "dot"
        }
      },
      "design": ["fields"]
    },
    {
      "components": ["field-messages"],
      "look": "changed",
      "was": "An empty ErrorSummary took one row gap above the first field.",
      "now": "It takes no room until it lists something.",
      "keep": {
        "none": "defect",
        "why": "The room belonged to nothing on screen."
      },
      "design": ["forms"]
    }
  ]
}
```

# The tinted area of `soft` tabs stands on the column's edge

- The first area of a `soft` strip starts on its column's edge, under the title above it. Before, the label stood there and the area reached 10 px outside the column.
- A label keeps 12 px to both ends of its area (10 px after a count), 10 px before, and a short first label stands in the middle on touch.
- The strip is a little wider: one that just fitted on a phone may scroll now and show its arrow.
- Find: `grep -rnE "variant=\"soft\"|tabsVariant" src`.
- Do: a strip in a parent that clips needs 4 px of padding at its start now, not 14. Remove a margin the app added to bring the area back into the column.
- Check: a page with `soft` tabs under its title, on a phone and on a desktop; a strip of four short tabs at 390 px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tabs"],
      "look": "changed",
      "was": "In `soft` the first label stood on the column's edge and its tinted area 10 px outside it, a label had 10 px to the ends of its area, and on touch a short first label stood at the start of its area.",
      "now": "The first tinted area stands on the column's edge, a label has 12 px to both ends (10 px after a count), and a short one stands in the middle.",
      "keep": {
        "manual": "Give each soft Tabs `class=\"[&>div]:-ms-3.5 [&_[role=tab]]:px-3.5 pointer-coarse:[&_[role=tab]:first-of-type]:justify-start\"`.",
        "find": "\\bTabs\\b"
      },
      "story": "components-choice-tabs--looks-compared",
      "design": ["navigation", "layout"]
    }
  ]
}
```

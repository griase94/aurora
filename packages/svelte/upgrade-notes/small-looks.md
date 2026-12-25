# InlineConfirm lines up with small buttons, a drill link's chevron follows its last word

- InlineConfirm is as tall as a small Button (32px, it was 36px) with 12px of padding, so the two
  line up in a row. Under a finger both are 44px tall.
  A label that wraps has 6px above and below it.
- DrillLink and QuietAction: where the label wraps, the chevron stands behind the last word. It hung
  between the lines at the edge of the label's box. A back link's chevron stands on the first line.
- RadioGroup `layout="cards"` with `columns="auto"` in a group wider than 64rem: three or four cards
  stand in one row, three above a wide card, and more than six in rows of four. Set `columns` to keep
  another number.
- Find: `grep -rnE "<(InlineConfirm|DrillLink|QuietAction|RadioGroup)" src`.
- Do: nothing. A test that reads the direct children of a drill link finds the label and the chevron
  one element deeper; `data-slot="drill-link-label"` and `"drill-link-chevron"` stay.
- Check: a row with an InlineConfirm beside a Button, a card head whose link wraps on a phone.

```json aurora-entry
{
  "changes": [
    {
      "components": ["inline-confirm"],
      "look": "changed",
      "was": "InlineConfirm was 36px tall, between a small and a medium Button.",
      "now": "It is 32px tall with 12px of padding, 44px under a finger, like a small Button.",
      "keep": {
        "css": [
          "button:has(> [data-slot=\"inline-confirm-label-stack\"]) { min-height: 2.25rem; padding-inline: 0.625rem; }"
        ]
      },
      "story": "components-actions-inlineconfirm--states"
    },
    {
      "components": ["drill-link", "quiet-action"],
      "look": "changed",
      "was": "Beside a label that wraps, the chevron hung between the lines, away from the text.",
      "now": "It stands behind the last word; on a back link, on the first line.",
      "keep": {
        "none": "defect",
        "why": "The chevron looked detached from its link."
      },
      "story": "components-actions-drilllink--in-context"
    },
    {
      "components": ["radio-group"],
      "look": "changed",
      "was": "Radio cards in a group wider than 64rem stood two in a row, or three from five cards on.",
      "now": "Three or four stand in one row (three above a wide card), more than six in rows of four.",
      "keep": {
        "manual": "Set `columns={2}` or `columns={3}` on the RadioGroup.",
        "find": "\\bRadioGroup\\b"
      },
      "story": "components-choice-radiogroup--layouts",
      "design": ["fields"]
    }
  ]
}
```

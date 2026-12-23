# Choices with a description stand closer on a phone

- Under a coarse pointer a choice of a `RadioGroup` in the list layout is 44 px high, or as high as
  its text. Before, a choice with a description, or with a label of two lines, got the padding of a
  one-line choice on top: about 20 px more for each one. One-line choices in `sm` and `md`, and
  cards, are unchanged; in `lg` and `xl` a one-line choice is 44 px too, where it was a little more.
- Find: `grep -rn "<RadioGroup" src`.
- Do: nothing, unless an own rule sets `padding-block` on `[data-slot="radio-group-item"]` to take
  that room away: remove it.
- Check: a group with descriptions at 390 px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["radio-group"],
      "look": "changed",
      "was": "Under a finger a choice with a description, or a label of two lines, was about 20px higher than its text needs.",
      "now": "It is 44px high, or as high as its text.",
      "keep": {
        "css": [
          "@media (pointer: coarse), (any-pointer: coarse) { [data-slot=\"radio-group\"] [data-slot=\"radio-group-items\"]:is([data-layout=\"list\"] > *) > [data-slot=\"radio-group-item\"][data-slot] { display: flex; padding-block: calc((2.75rem - 1lh) / 2); } }",
          "@media (pointer: coarse), (any-pointer: coarse) { [data-orientation=\"horizontal\"][data-layout=\"list\"] > [data-slot=\"radio-group-items\"][data-slot] { align-items: normal; } }"
        ]
      },
      "design": ["fields"]
    }
  ]
}
```

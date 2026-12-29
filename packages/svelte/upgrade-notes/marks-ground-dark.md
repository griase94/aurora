# In Dark an empty checkbox or radio is filled in like a field, and a negative number has a true minus

- An empty `Checkbox`, `RadioGroup` and `OptionGrid` mark read `--au-field-ground` like every field. In Light it is the card's white,
  as before. In Dark the mark had the card's colour: lighter than a page, no step on a card and darker than a dialog. Now
  it is one step lighter than each of them, and its edge keeps its contrast. A disabled empty one lies flat, like a disabled
  field.
- A ticked and disabled mark in Dark is a slab one step above its surface with a quiet tick. It was light grey with a white
  tick, the brightest thing in the form.
- A disabled card of a `RadioGroup` (`layout="cards"`) has no ground in Dark and a hairline for an edge, like a disabled
  field. It was a step lighter than the cards one can choose. In Light nothing changes.
- `NumberField` and `MoneyField` write a negative number with the minus sign (U+2212), as `Money` and `formatValue` do. A
  hyphen and a minus are both taken when typed or pasted, `NumberField` shows the hyphen while it is edited, and the value,
  `bind:text` and what the form sends are unchanged. Without JavaScript a form sends the text as the server wrote it, now
  with U+2212: `parseMoneyText` and `parseNumber` read it, a reading of your own (`Number()`, a pattern) has to take it.
- Find: `grep -rnE -A6 "(toHaveValue|inputValue|DisplayValue|\.value\b)" tests src | grep -E "['\"/(]-[0-9]"` lists tests that read
  a negative number from a field. Do: expect `−` (U+2212) at rest, or read the value the form sends.
- Check: a form with checkboxes on a card and in a dialog, in Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["checkbox", "option-grid"],
      "look": "changed",
      "was": "In Dark an empty box had the card's colour, and a ticked and disabled one was light grey.",
      "now": "An empty box is one step lighter than its surface like a field; a ticked and disabled one is a quiet slab.",
      "why": "The same box was lighter than a page and darker than a dialog, and the disabled one was the brightest mark of the form.",
      "keep": {
        "manual": "Give the box its old colours where the app draws its checkboxes: `boxProps={{ class: checked ? undefined : disabled ? \"bg-secondary\" : \"bg-card\" }}`, and `\"bg-ink-300 not-forced-colors:[&_svg]:text-primary-foreground\"` for a ticked and disabled one. The circle of an OptionGrid, in a stylesheet of the app, outside its layers: @media (forced-colors: none) { [data-slot=option-radio] { background: var(--card); } }"
      },
      "story": "components-fields-field--grounds",
      "design": ["fields", "colour"]
    },
    {
      "components": ["radio-group"],
      "look": "changed",
      "was": "In Dark an empty circle had the card's colour, a chosen and disabled one was light grey, and a disabled card was lighter than the others.",
      "now": "An empty circle is one step lighter than its surface like a field; a chosen and disabled one is a quiet slab; a disabled card has no ground and a hairline.",
      "why": "The same circle was lighter than a page and darker than a dialog, and the disabled one was the brightest mark of the form.",
      "keep": {
        "css": [
          "@media (forced-colors: none) { [data-slot=\"radio-group-item\"]:not([data-disabled])[data-state=\"unchecked\"] > [data-slot=\"radio-group-indicator\"][data-slot], [data-indicator=\"ring\"] [data-slot=\"radio-group-item\"]:not([data-disabled])[data-state=\"checked\"] > [data-slot=\"radio-group-indicator\"][data-slot] { background: var(--card); } }",
          "@media (forced-colors: none) { [data-slot=\"radio-group-item\"][data-disabled][data-state=\"unchecked\"] > [data-slot=\"radio-group-indicator\"][data-slot] { background: var(--secondary); } }",
          "@media (forced-colors: none) { [data-slot=\"radio-group-item\"][data-disabled][data-state=\"checked\"] > [data-slot=\"radio-group-indicator\"][data-slot][data-slot] { border-color: var(--ink-300); background: var(--ink-300); } }",
          "@media (forced-colors: none) { [data-slot=\"radio-group-item\"][data-disabled][data-state=\"checked\"] > [data-slot=\"radio-group-indicator\"][data-slot]::after { background: var(--au-on-selected); } }",
          "[data-layout=\"cards\"] [data-slot=\"radio-group-item\"][data-slot][data-disabled] { background: var(--secondary); box-shadow: none; }"
        ]
      },
      "story": "components-fields-field--grounds",
      "design": ["fields", "colour"]
    },
    {
      "components": ["money-field", "number-field"],
      "look": "changed",
      "was": "A negative number was written with a hyphen.",
      "now": "It is written with the minus sign (U+2212).",
      "keep": {
        "none": "defect",
        "why": "The hyphen is short and high beside the minus every other number of the kit has."
      },
      "design": ["fields", "type"]
    }
  ]
}
```

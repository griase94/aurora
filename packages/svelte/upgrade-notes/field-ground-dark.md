# In Dark a field lies one step below the surface it stands on

- Every field reads `--au-field-ground`. In Light it is the card's white, as before. In Dark it was
  the card's colour, so a field on a card had only its thin edge; now it is a dark layer over the
  surface, and the field shows on a page, a card and a dialog alike. A hero amount or date on a card
  has the same ground in Dark. A disabled field in Dark has no ground of its own instead of the
  page's colour, so it lies flat where a field to type in is cut in.
- `CopyField`, option cards, checkboxes and radios keep the card's colour.
- Find: `grep -rnE "border-field-edge[^\"]*bg-card|bg-card[^\"]*border-field-edge" src` lists inputs
  an app draws itself.
- Do: give those `bg-(--au-field-ground)` in place of `bg-card`, or they stand out beside the
  library's fields in Dark.
- Decide: a brand of its own names its own ground in the same place as its other tokens; the
  read-only ground follows it.
- Check: a form on a card and one in a dialog, in Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "date-field",
        "field-class",
        "hero-field",
        "input",
        "list-toolbar",
        "money-field",
        "select",
        "smart-field",
        "styles",
        "textarea",
        "tokens"
      ],
      "look": "changed",
      "was": "In Dark a field had the colour of the card it lies on, and a disabled one the colour of the page.",
      "now": "In Dark a field lies one step below its surface, and a disabled one lies flat on it.",
      "why": "On a card only a thin edge told the field from its ground.",
      "keep": {
        "css": "[data-aurora-brand], [data-theme] { --au-field-ground: var(--au-surface-raised); --au-field-hero-well: var(--au-surface-hero); --au-field-disabled-ground: light-dark(var(--au-surface-sunken), var(--au-surface)); }"
      },
      "story": "components-fields-field--grounds",
      "design": ["fields", "colour"]
    }
  ]
}
```

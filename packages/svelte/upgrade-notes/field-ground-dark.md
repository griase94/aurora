# In Dark a field is one step lighter than the surface it stands on

- Every field reads `--au-field-ground`. In Light it is the card's white, as before. In Dark it was
  the card's colour, so a field on a card had only its thin edge; now it is a light layer over the
  surface, and the field shows on a page, a card and a dialog alike. A hero amount or date on a card
  has the same ground in Dark.
- `data-aurora-fields` on the root picks the direction: `raised` is the default, `recessed` makes a
  field a well in its surface, `custom` takes `--au-fields-white`, `--au-fields-layer` and, for a dark
  layer, `--au-fields-clip: padding-box`.
- A disabled field in Dark has no ground of its own instead of the page's colour, so it lies flat
  beside a field to type in (`--au-field-disabled-ground`, a slot of the brand).
- The quiet words in a field (placeholder, ghost, the text of `leading` and `trailing`) are a little
  lighter in Dark, so that they keep 4.5:1 in a dialog (`--au-field-placeholder`).
- `CopyField`, option cards, checkboxes and radios keep the card's colour.
- Find: `grep -rnE "border-field-edge[^\"]*bg-card|bg-card[^\"]*border-field-edge" src` lists inputs
  an app draws itself. Do: give those `bg-(--au-field-ground)` in place of `bg-card`, or they stand
  out beside the library's fields in Dark.
- Find: `grep -rnE -- "--(au-field-disabled-ground|au-surface-raised|card):" src`. Do: generate a
  brand sheet made by `createBrand` again, or its disabled fields keep the page's colour in Dark. A
  part of a page that sets its own `--au-surface-raised` sets `--au-field-ground` too where its
  fields should follow in Light.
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
      "was": "In Dark a field had the colour of the card it lies on.",
      "now": "In Dark a field is one step lighter than the surface it stands on.",
      "why": "On a card only a thin edge told the field from its ground.",
      "keep": {
        "css": "[data-aurora-brand], [data-theme] { --au-field-ground: var(--au-surface-raised); --au-field-hero-well: var(--au-surface-hero); --au-field-placeholder: var(--au-ink-3); }"
      },
      "story": "components-fields-field--grounds",
      "design": ["fields", "colour"]
    },
    {
      "components": ["list-query", "tokens"],
      "look": "changed",
      "was": "In Dark a disabled field had the colour of the page, a list's search a quiet fill.",
      "now": "It lies flat: the quiet edge and ink, and no ground of its own.",
      "why": "Beside fields with a ground of their own, a filled one would read as one to type in.",
      "keep": {
        "manual": "Set `--au-field-disabled-ground: light-dark(var(--au-surface-sunken), var(--au-surface))` in the brand's own sheet, or on `[data-aurora-brand]` in the app's stylesheet where the app uses the default brand."
      },
      "story": "components-fields-field--grounds",
      "design": ["fields", "colour"]
    }
  ],
  "regenerate": ["brand-css"]
}
```

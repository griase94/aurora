# The row menu's dots are larger on a phone

- Below 768 px, and under a coarse pointer at any width, the three dots of `RowActionsMenu` are about 4 px
  each instead of 2.5. The button stays 44 px and rows keep their height. With a mouse
  from 768 px up nothing changes.
- In a phone row (below 30rem of row) the dots stand on the name's first line, level with an amount beside the name; they
  stood between the first two lines, and `--au-row-menu-middle: 1.25rem` puts them back there. A status on the facts' line is centred on it and stands 4 px under the amount
  instead of 3, so such a row may be 1 px higher.
- Offered: `phoneLayout="status-first"` on an `EntityRow` or `EntityList` (app-wide `entityRowPhoneLayout` on
  `AuroraRoot`) puts the status before the first fact, in one place in every phone row; the facts wrap after it. The
  default stays `compact`. Two facts that belong together go into one element.
  A row of your own on the row grid writes `data-after-facts` on its trail when a meta stands before it.
- For dots of a middle size, about 3.3 px, set `--au-row-menu-glyph: 1.25rem` and `--au-row-menu-stroke: 2`.
- An icon inside a square trigger built from `KEBAB_TRIGGER` gets the same size there, whatever size class it has. Where that icon had a size of its own, set both hooks on that trigger.
- Find: `grep -rnE "KEBAB_TRIGGER|row-actions-trigger" src`.
- Do: remove a rule of your own that enlarged the dots. To keep the earlier size set
  `--au-row-menu-glyph: var(--icon-md)` and `--au-row-menu-stroke: 1.75`, on `:root` or on one list.
- Check: a list with row menus at 390 px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["entity-row"],
      "look": "changed",
      "was": "On a phone the three dots of a row's menu were 2.5 px each, in a 16 px icon.",
      "now": "They are about 4 px each, in a 22 px icon. The 44 px button and the row's height stay.",
      "keep": {
        "css": ":root { --au-row-menu-glyph: var(--icon-md); --au-row-menu-stroke: 1.75; }"
      },
      "story": "components-overlays-rowactionsmenu--phone-dots",
      "design": ["lists"]
    },
    {
      "components": ["styles"],
      "look": "changed",
      "was": "In a phone row the menu's dots stood between the name and the facts.",
      "now": "They stand on the name's first line, level with an amount beside it.",
      "keep": { "css": ":root { --au-row-menu-middle: 1.25rem; }" },
      "story": "components-data-display-entityrow--phone-real-lengths",
      "design": ["lists"]
    },
    {
      "components": ["styles"],
      "look": "changed",
      "was": "In a phone row a status stood 1.5 px lower than the facts beside it.",
      "now": "It is centred on the facts' line.",
      "keep": {
        "none": "defect",
        "why": "Parts of one line did not share its middle."
      },
      "story": "components-data-display-entityrow--phone-real-lengths",
      "design": ["lists"]
    }
  ]
}
```

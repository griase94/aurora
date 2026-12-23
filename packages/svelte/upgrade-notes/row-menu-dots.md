# The row menu's dots are larger on a phone

- Below 768 px, and under a coarse pointer at any width, the three dots of `RowActionsMenu` are about 4 px
  each instead of 2.5. The button stays 44 px and rows keep their height. With a mouse
  from 768 px up nothing changes.
- An icon inside a trigger built from `KEBAB_TRIGGER` gets the same size there, whatever size class it has. Where that icon had a size of its own, set both hooks on that trigger.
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
    }
  ]
}
```

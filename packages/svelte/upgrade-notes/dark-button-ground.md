# In Dark a secondary button stands out from what it lies on

- Before, a secondary Button in Dark had the colour of a card wherever it stood: darker than a
  dialog, a sheet or a menu, and the same as a text field beside it. Now it is a light layer,
  one step above the surface under it. Toolbar buttons (`TOOLBAR_BUTTON`, a ListHead's actions
  and its sort button) and the month arrows of a calendar follow. In Light nothing changes at
  rest; a toolbar button and a month arrow take the Button's hover, a hair darker than theirs.
- The ground is see-through in Dark. Where a secondary button lies on a picture or on a bar
  without a ground of its own, look at it once.
- Keep the previous look: set `--au-button-secondary-ground` and
  `--au-button-secondary-ground-hover` as the block below does.
- Find: `grep -rnE "bg-card" src | grep -iE "button|toolbar"`. Do: a button of your own that
  copies the old look (`bg-card` and a button's edge) takes
  `bg-(--au-button-secondary-ground)`, with `hover:bg-(--au-button-secondary-ground-hover)`.
- Check in Dark: a dialog with a cancel button under a field, a list's toolbar, a form's footer.

```json aurora-entry
{
  "changes": [
    {
      "components": ["button", "icon-button", "list-toolbar", "date-field"],
      "look": "changed",
      "was": "In Dark a secondary button had the card's colour on every surface, so in a dialog it looked like a field.",
      "now": "In Dark it is a light layer, one step above the surface it stands on.",
      "keep": {
        "css": ":root, [data-aurora-brand], [data-theme] { --au-button-secondary-ground: var(--au-surface-raised); --au-button-secondary-ground-hover: color-mix(in oklch, var(--au-surface-raised), var(--au-ink-1) 6%); }"
      },
      "story": "components-actions-button--grounds",
      "design": ["buttons", "colors"]
    },
    {
      "components": ["tokens"],
      "look": "same",
      "why": "Two new roles that only the neutral buttons read."
    }
  ]
}
```

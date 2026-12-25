# In Dark a secondary button stands out from what it lies on

- Before, a secondary Button in Dark had the colour of a card wherever it stood: darker than a
  dialog, a sheet or a menu, and the same as a text field beside it. Now it is a light layer,
  one step above the surface under it. Toolbar buttons (`TOOLBAR_BUTTON`, a ListHead's actions
  and its sort button) and a calendar's month arrows and clear button follow.
- In Light a secondary Button does not change. The buttons that follow take its hover, a hair
  darker than theirs was, and a calendar's clear button is white instead of the page's tint.
- A disabled secondary Button, `critical`, `warn` and a ListHead's action too, has no ground and a hairline for an edge, in Light and
  Dark. Before, it wore the grey of a secondary under a pointer. A disabled primary or success button stays grey.
- A ListHead's icon-only sort button draws the same edge as the buttons beside it, in Light and Dark.
- The ground is see-through in Dark. Where a secondary button lies on a picture or on a bar
  without a ground of its own, look at it once.
- Keep the previous look: set `--au-button-secondary-ground` and
  `--au-button-secondary-ground-hover` as the block below does. It holds for the buttons that
  follow too, except for the two differences in Light above. The disabled look has two roles of
  its own, `--au-button-secondary-ground-off` and `--au-button-secondary-edge-off`.
- Find: `grep -rnE "bg-card" src | grep -iE "button|toolbar"`. Do: a button of your own that
  copies the old look (`bg-card` and a button's edge) takes
  `bg-(--au-button-secondary-ground)`, with `hover:bg-(--au-button-secondary-ground-hover)`.
- Check in Dark: a dialog with a cancel button under a field, a list's toolbar, a form's footer.

```json aurora-entry
{
  "changes": [
    {
      "components": ["button", "icon-button"],
      "look": "changed",
      "was": "In Dark a secondary button had the card's colour on every surface, so in a dialog it looked like a field.",
      "now": "In Dark it is a light layer, one step above the surface it stands on.",
      "keep": {
        "css": ":root, [data-aurora-brand], [data-theme] { --au-button-secondary-ground: var(--au-surface-raised); --au-button-secondary-ground-hover: color-mix(in oklch, var(--au-surface-raised), var(--au-ink-1) 6%); }"
      },
      "story": "components-actions-button--grounds",
      "design": ["buttons", "colour"]
    },
    {
      "components": ["button", "icon-button"],
      "look": "changed",
      "was": "A disabled secondary button wore the grey ground of one under a pointer.",
      "now": "It has no ground and a hairline for an edge.",
      "keep": {
        "css": ":root, [data-aurora-brand], [data-theme] { --au-button-secondary-ground-off: var(--au-disabled-fill); --au-button-secondary-edge-off: var(--au-disabled-edge); }"
      },
      "story": "components-actions-button--states-by-emphasis",
      "design": ["buttons"]
    },
    {
      "components": ["list-toolbar"],
      "look": "changed",
      "was": "A disabled action of a ListHead kept its ground and its edge; only its ink went quiet.",
      "now": "It has no ground and a hairline for an edge, like a disabled secondary button.",
      "keep": {
        "manual": "On an element around the list's head set `--au-button-secondary-ground-off: var(--au-button-secondary-ground)` and `--au-button-secondary-edge-off: var(--au-button-edge)`."
      },
      "design": ["buttons", "lists"]
    },
    {
      "components": ["list-toolbar"],
      "look": "changed",
      "was": "The icon-only sort button of a ListHead had no edge in a row of buttons that have one.",
      "now": "It draws the edge of the row's other buttons.",
      "keep": {
        "manual": "Name the button by the testId your SortButton has: [data-testid=\"member-sort\"] { border-color: transparent; }"
      },
      "design": ["buttons", "lists"]
    },
    {
      "components": ["list-toolbar", "date-field"],
      "look": "changed",
      "was": "In Dark a toolbar button and a calendar's own buttons had one fixed colour on every surface.",
      "now": "They wear the ground and the hover of a secondary Button, a light layer in Dark.",
      "keep": {
        "manual": "The Button's block brings their ground in Dark back. What stays: their hover is the Button's, a hair darker in Light, and a calendar's clear button is white in Light."
      },
      "story": "components-actions-button--grounds",
      "design": ["buttons", "lists"]
    },
    {
      "components": ["tokens"],
      "look": "same",
      "why": "Four new roles that only the secondary buttons read."
    }
  ]
}
```

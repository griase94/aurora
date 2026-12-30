# In Dark a tint on a dialog, a sheet or a menu lies below it

- In Dark an overlay is lighter than a card, about as light as a tint made for the card, so a callout or a chosen row in a
  dialog was hardly set off from it. On an overlay a tint is mixed into a darker ground now and lies there like a well, in its
  own hue. Text on it gains contrast. Light does not change, nor does a tint on a page or
  on a card of the page.
- A card inside an overlay is part of it, so its tints are the deeper ones too and stand off it less than before: an error pill by
  1.1:1 instead of 1.3:1, a chosen row by 1.04:1 instead of 1.2:1. Do, for the tints of a card on the page:
  `data-aurora-plane="page"` on the card. A tint role the app sets itself needs the rule below there too. Find the overlays,
  and look in them and in the components they show for a card (`CARD_SURFACE`, `bg-card`, `var(--card)`, StatCard):
  `grep -rlE "(Dialog|Sheet|Popover)\.?Content|<(BottomSheet|ConfirmDialog|Popover)" src`.
- The grounds of a balance and of a chart (`--au-figure-*-tint`, `--au-chart-*-tint`) are fixed colours in Dark and stay as they are on
  an overlay.
- Dialog, ConfirmDialog, Sheet, BottomSheet, Popover, DropdownMenu, Combobox, Toggletip, the search field's suggestions, the
  panel of GlobalSearch, the flyout of a navigation rail and the toasts do it themselves, with the new attribute `data-aurora-plane="overlay"`. A toast
  with the `tint` face stays as it is, and so does a dialog in `presentation="fullscreen"` on a phone: it is the page.
- The phone drawer of an AppShell is the sidebar over the page: in Dark it has the sidebar's own ground now, without the light
  step of an overlay, so the row of the current page shows in it as it does in the sidebar.
- An app that draws an overlay itself: put the attribute on it. Find: `grep -rnE "bg-popover|surface-overlay|--(color-)?popover([^-a-z]|$)" src`.
- An app that sets a tint role itself, by its new or its old name (`--au-warn-tint`, `--sev-warn-tint`), sets it for the page
  only: the overlays compute the role again, in Light too. Find:
  `grep -rnE -- "--([a-z-]+-tint(-hover)?|au-current-fill|au-pill-on-ground)([\"'],|[\"']?\s*(:|=|$))" src`.
  Do: one rule with the overlays in its selector and both modes in its value,
  `[data-aurora-brand], [data-aurora-plane] { --au-warn-tint: light-dark(<light>, <dark>); }`. A separate rule for Dark does not
  reach them that way: the overlay matches the first rule itself, so it would keep the Light tint. The CSS the
  entry `critical-tint-in-dark` gives to keep the old ground of an error reaches the overlays by itself.
- A test that reads the colour of a tint inside an overlay in Dark finds another one. Find:
  `grep -rnE -A6 "getComputedStyle|toHaveCSS" src tests | grep -iE "background|-tint"`. Roles, names and slots are as before.
- An app that sets `--au-tint-ground` (old name `--tint-ground`) sets it for the overlays too: in Dark they put 30 % black into it. An
  app with a tint of its own, mixed into it: mix it into `--au-tint-plane` and declare it for `[data-aurora-plane]` too, so it lies in a
  Dark dialog like the others. Until then it looks as before. Find both: `grep -rnE -- "--(au-)?tint-ground" src`.
- Check in Dark: an error in a form dialog, a warning in a sheet, a chosen option in a menu, a status pill on a card in a dialog.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "tokens",
        "dialog",
        "sheet",
        "popover",
        "dropdown-menu",
        "toggletip",
        "toast",
        "side-nav",
        "list-query",
        "global-search",
        "delta"
      ],
      "look": "changed",
      "was": "In Dark a tint on an overlay had the overlay's own lightness (1.0 to 1.1:1).",
      "now": "It lies below the overlay, told apart from it in every tone (1.1 to 1.3:1 in the default tones), in its own hue.",
      "keep": {
        "css": "[data-aurora-plane=\"overlay\"] { --au-plane-well: 0%; }"
      },
      "story": "foundations-theming-and-brands--tints-on-an-overlay",
      "design": ["colour", "overlays"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "In Dark the phone drawer was a step lighter than the sidebar, as light as the ground of the current page's row (1.0:1).",
      "now": "It has the sidebar's ground, and the row shows as it does there.",
      "keep": {
        "none": "defect",
        "why": "The current page could be told by its ink alone."
      },
      "story": "components-page-frames-appshell--phone",
      "design": ["navigation", "elevation"]
    },
    {
      "components": ["postcode-city"],
      "look": "same",
      "why": "Its list of towns names its plane like every overlay; it holds no tint."
    }
  ]
}
```

# In Dark a tint on a dialog, a sheet or a menu lies below it

- In Dark an overlay is lighter than a card, about as light as a tint made for the card, so a callout or a chosen row in a
  dialog was hardly set off from it. On an overlay a tint is mixed into the page's ground now and lies there like a well. Text
  on it gains contrast. Light does not change, nor does a tint on a page or a card.
- Dialog, ConfirmDialog, Sheet, BottomSheet, Popover, DropdownMenu, Combobox, Toggletip, the search field's suggestions, the
  panel of GlobalSearch, the flyout of a navigation rail and the toasts do it themselves, with the new attribute `data-aurora-plane="overlay"`. A toast
  with the `tint` face stays as it is, and so does a dialog in `presentation="fullscreen"` on a phone: it is the page.
- The phone drawer of an AppShell is the sidebar over the page: in Dark it has the sidebar's own ground now, without the light
  step of an overlay, so the row of the current page shows in it as it does in the sidebar.
- An app that draws an overlay itself: put the attribute on it. Find: `grep -rnE "bg-popover|surface-overlay|--(color-)?popover\b" src`.
- An app that sets a tint role itself, by its new or its old name (`--au-warn-tint`, `--sev-warn-tint`), sets it for the page
  only: the overlays compute the role again, in Light too. Find:
  `grep -rnE -- "--([a-z-]+-tint(-hover)?|au-current-fill|au-pill-on-ground)([\"'],|[\"']?\s*(:|=|$))" src`.
  Do: one rule with the overlays in its selector and both modes in its value,
  `[data-aurora-brand], [data-aurora-plane] { --au-warn-tint: light-dark(<light>, <dark>); }`. A separate rule for Dark does not
  reach them that way: the overlay matches the first rule itself, so it would keep the Light tint. The CSS the
  entry `critical-tint-in-dark` gives to keep the old ground of an error reaches the overlays by itself.
- A test that reads the colour of a tint inside an overlay in Dark finds another one. Find:
  `grep -rnE -A6 "getComputedStyle|toHaveCSS" src tests | grep -iE "background|-tint"`. Roles, names and slots are as before.
- `--au-tint-ground` (old name `--tint-ground`) is the ground of a tint on a page or a card. An app that sets it changes the overlays in
  Dark no longer: they mix into `--au-surface`; set `--au-tint-plane` for `[data-aurora-plane="overlay"]` to have them follow. An app with a tint
  of its own, mixed into it: mix it into `--au-tint-plane` and declare it for `[data-aurora-plane]` too, so it lies in a Dark
  dialog like the others. Until then it looks as before. Find both: `grep -rnE -- "--(au-)?tint-ground" src`.
- Check in Dark: an error in a form dialog, a warning in a sheet, a chosen option in a menu, a toast of each tone.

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
      "now": "It lies below the overlay, told apart from it in every tone; its text gains contrast.",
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

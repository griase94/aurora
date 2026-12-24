# Buttons, rims and footers of the overlays are one family

- In Dark a secondary `Button` on a Dialog, Sheet, Popover or menu is a step lighter than that
  surface. It had the colour of a page's card there, darker than the surface, like an empty field.
  Light, a fullscreen Dialog and a button on a card inside a dialog are as before.
- `Popover`, `DropdownMenu`, `Combobox`, the calendar and `Tooltip` draw one rim. Their box keeps
  its size: the 1px of the old border is padding now, and forced colours paint an outline.
- A `Popover` shown as a sheet has the button labels of a Dialog's footer. The description of a
  `BottomSheet` is the one of a Sheet. The groups in a `Sheet.Body` stand 16px apart, as in a
  Dialog.
- A `FormFooter` without `secondary` puts its submit at the end edge inside a Dialog, Sheet or
  Popover, from 640px, and the reason at the start.
- Find: `grep -rnE "bg-card|(Popover|DropdownMenu)\.Content[^>]*(border|p-)|--popover-pad" src`.
- Decide: a button of your own that paints `bg-card` on an overlay takes
  `bg-(--au-button-ground,var(--card))`. On a card of your own inside an overlay, `CARD_SURFACE`
  gives the page's button back; a card written by hand sets `[--au-button-ground:initial]`. A
  Popover or menu with a padding of your own, `p-0` too, is 2px less high than before: add 1px
  of padding where that matters.
- Check: a dialog with a secondary button in Dark, and one form in a sheet from 640px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["button", "date-field", "card-class", "styles"],
      "look": "changed",
      "was": "In Dark a secondary button on a dialog, sheet, popover or menu had the card's colour, darker than the surface, like an empty field; so had the calendar's arrows.",
      "now": "It is a step lighter than the surface, with the same edge.",
      "keep": {
        "css": [
          ":is([data-slot=\"dialog-content\"], [data-slot=\"sheet-content\"], [data-slot=\"popover-content\"], [data-slot=\"combobox-content\"], [data-slot=\"dropdown-menu-content\"])[data-slot][data-slot] { --au-button-ground: var(--card); }"
        ]
      },
      "story": "components-overlays-bottomsheet--states",
      "design": ["overlays", "buttons"]
    },
    {
      "components": ["dialog"],
      "look": "changed",
      "was": "In a window lower than 30rem the X of a ConfirmDialog stood 5 to 9px above the line of its badge and title.",
      "now": "It stands on that line.",
      "keep": {
        "none": "defect",
        "why": "It was moved for a header without a badge."
      },
      "story": "components-overlays-confirmdialog--playground",
      "design": ["overlays"]
    },
    {
      "components": ["popover"],
      "look": "changed",
      "was": "Shown as a sheet, a popover's small footer buttons were 44px high and kept a 13px label of medium weight.",
      "now": "Their label is 14px and semibold, as in the footer of a Dialog or a Sheet.",
      "keep": {
        "none": "defect",
        "why": "A full-width button had the label of a small one."
      },
      "story": "components-overlays-popover--as-sheet",
      "design": ["overlays"]
    },
    {
      "components": [
        "popover",
        "dropdown-menu",
        "combobox",
        "date-field",
        "tooltip"
      ],
      "look": "changed",
      "was": "A transparent border stood round the hairline, so the surface had a second rim: a pixel of its own colour outside the line.",
      "now": "The hairline is the edge.",
      "keep": {
        "none": "defect",
        "why": "The second rim came from the border that forced colours needed; an outline does that now."
      },
      "story": "components-overlays-popover--states",
      "design": ["overlays"]
    },
    {
      "components": ["bottom-sheet"],
      "look": "changed",
      "was": "The description of a bottom sheet was 12px and grey.",
      "now": "It is 15px in the ink of a Sheet's description.",
      "keep": {
        "none": "accessibility",
        "why": "In Dark the grey had 4.4:1 on the sheet, under the 4.5:1 small text needs."
      },
      "story": "components-overlays-bottomsheet--states",
      "design": ["overlays"]
    },
    {
      "components": ["FormFooter"],
      "look": "changed",
      "was": "In a dialog, sheet or popover a form footer with one button had it at the start edge from 640px.",
      "now": "The button stands at the end edge, where the footers of those surfaces have the act, and the reason at the start.",
      "keep": {
        "manual": "To keep the act at the start edge, build that footer from Button and GateReason with GATED_ACTION_ROW, and STICKY_FOOTER with use:stickyFooter where it is pinned."
      },
      "story": "components-overlays-sheet--pinned-form-footer",
      "design": ["overlays", "forms"]
    },
    {
      "components": ["sheet"],
      "look": "changed",
      "was": "The groups in a sheet's body stood 20px apart, 4px more than in a dialog.",
      "now": "They stand 16px apart in both.",
      "keep": {
        "css": [
          "[data-slot=\"sheet-content\"][data-slot][data-slot] [data-slot=\"sheet-body\"] { gap: 1.25rem; }"
        ]
      },
      "story": "components-overlays-sheet--long-form",
      "design": ["overlays", "forms"]
    }
  ]
}
```

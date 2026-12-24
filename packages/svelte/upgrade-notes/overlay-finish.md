# Rims, footers and gaps of the overlays are one family

- `Popover`, `DropdownMenu`, `Combobox`, the calendar and `Tooltip` draw one rim. Their box keeps
  its size: the 1px of the old border is padding now, and forced colours paint an outline.
- A `Popover` shown as a sheet has the button labels of a Dialog's footer. The description of a
  `BottomSheet` is the one of a Sheet. The groups in a `Sheet.Body` stand 16px apart, as in a
  Dialog.
- A `Popover` with a title stands 4px off its button, as one without and as a menu.
- A `FormFooter` without `secondary` puts its submit at the end edge inside a Dialog, Sheet or
  Popover, from 640px, and the reason at the start.
- A `Sheet.Body` or `Dialog.Body` without a footer under it fades over its last 64px while more
  follows. The X of a surface that scrolls as a whole stands on a plate with an edge.
- A `DropdownMenu` taller than its window fades at each edge its rows go on under.
- Where the buttons of a Dialog, Sheet or Popover footer do not fit side by side, the act stands
  under Cancel, as it does on a phone.
- A side sheet keeps its title, X, fields and buttons clear of the camera of a phone on its side.
- Find: `grep -rnE "(Popover|DropdownMenu)\.Content[^>]*(border|p-)|--popover-pad" src`.
- Decide: a Popover or menu with a padding of your own, `p-0` too, is 2px less high than before:
  add 1px of padding where that matters.
- Check: one form in a sheet from 640px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["sheet", "dialog", "bottom-sheet"],
      "look": "changed",
      "was": "A body without a footer under it ended at the sheet's edge as if it were complete, also where more followed.",
      "now": "Its last 64px fade while more follows, and nothing is faded at its end.",
      "keep": {
        "css": ":is([data-slot=\"sheet-body\"], [data-slot=\"dialog-body\"])[data-more] { mask-image: none; }"
      },
      "story": "components-overlays-bottomsheet--long-list",
      "design": ["overlays"]
    },
    {
      "components": ["sheet", "dialog"],
      "look": "changed",
      "was": "In a low window the X stood on a plate without an edge, which cut a corner out of a field that passed under it.",
      "now": "The plate has a hairline edge and a small drop shadow.",
      "keep": {
        "none": "defect",
        "why": "Over a field the X read as that field's own button to clear it, and it closes the sheet."
      },
      "story": "components-overlays-sheet--short-window",
      "design": ["overlays"]
    },
    {
      "components": ["ConfirmDialog"],
      "look": "changed",
      "was": "Under a subtitle the consequence stood 6px away, so title, subtitle and sentence read as one block.",
      "now": "It stands 12px away; without a subtitle nothing changed.",
      "keep": {
        "css": "[data-slot=\"dialog-header\"]:has([data-slot=\"confirm-dialog-badge\"]) > [data-slot=\"dialog-description\"] { margin-top: 0; }"
      },
      "story": "components-overlays-confirmdialog--playground",
      "design": ["overlays"]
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
        "list-query",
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
      "components": ["dropdown-menu"],
      "look": "changed",
      "was": "A menu taller than its window ended at the edge as if it were complete.",
      "now": "Its rows fade over 32px at most at each edge they go on under, and a row reached by key stops clear of the fade.",
      "keep": {
        "css": [
          "[role=\"menu\"][role][data-more-above]::before, [role=\"menu\"][role][data-more]::after { content: none; }",
          "[role=\"menu\"][role] { scroll-padding-block: auto; }"
        ]
      },
      "story": "components-overlays-dropdownmenu--playground",
      "design": ["overlays"]
    },
    {
      "components": ["popover"],
      "look": "changed",
      "was": "A popover with a title stood 8px off its button, and one without a title 4px.",
      "now": "Both stand 4px off, as a DropdownMenu does.",
      "keep": {
        "manual": "Set sideOffset={8} on a Popover.Content that has a Popover.Title."
      },
      "story": "components-overlays-popover--playground",
      "design": ["overlays"]
    },
    {
      "components": ["bottom-sheet"],
      "look": "changed",
      "was": "The description of a bottom sheet was 12px and grey.",
      "now": "It is 15px in the ink of a Sheet's description.",
      "keep": {
        "manual": "In an app stylesheet, outside any layer: [data-preset=\"bottom-sheet\"] [data-slot=\"sheet-description\"] { font-size: var(--text-meta); line-height: var(--text-meta--line-height); }. Leave the ink: in Dark the grey had 4.4:1 on the sheet, and small text needs 4.5:1."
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
    },
    {
      "components": ["dialog", "sheet"],
      "look": "changed",
      "was": "In a centred dialog or a sheet beside the page the last button of a footer stood above the others where they did not fit side by side.",
      "now": "It stands under them, as in a docked dialog or sheet.",
      "keep": {
        "css": [
          "[data-slot=\"dialog-content\"][data-presentation=\"centered\"] [data-slot=\"dialog-footer\"] { flex-wrap: wrap-reverse; }",
          "[data-slot=\"sheet-content\"][data-presentation=\"sheet\"] [data-slot=\"sheet-footer\"] { flex-wrap: wrap-reverse; }"
        ]
      },
      "story": "components-overlays-dialog--playground",
      "design": ["overlays", "forms"]
    },
    {
      "components": ["popover"],
      "look": "changed",
      "was": "In a popover the last button of a footer stood above the others where they did not fit side by side.",
      "now": "It stands under them, as in a dialog.",
      "keep": {
        "manual": "Give that Popover.Footer class=\"flex-wrap-reverse\".",
        "find": "Popover\\.Footer|PopoverFooter"
      },
      "story": "components-overlays-popover--playground",
      "design": ["overlays", "forms"]
    },
    {
      "components": ["sheet"],
      "look": "changed",
      "was": "On a phone held on its side the title, the X and the fields of a side sheet could lie under the camera.",
      "now": "The sheet's inline padding is as wide as the camera's strip on that side; it is unchanged where there is none.",
      "keep": {
        "none": "defect",
        "why": "Content under the camera cannot be read or pressed."
      },
      "story": "components-overlays-sheet--states",
      "design": ["overlays"]
    }
  ]
}
```

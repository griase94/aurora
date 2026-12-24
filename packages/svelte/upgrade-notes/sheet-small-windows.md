# A sheet keeps its way out and its room in a small window

- In a window lower than 30rem (400 % zoom, a phone on its side) a `Sheet` with a `Sheet.Body`
  scrolls as one, as a Dialog does: only the X stays, the footer stands at the end of the content.
- A `BottomSheet` with more choices than fit scrolls them under its title. The title, the grabber
  and the X no longer scroll away. The choices sit in a `Sheet.Body` now.
- With a phone's keyboard open, a sheet from the side or the top ends where the keyboard starts.
- Where a dialog or a sheet scrolls as a whole, text no longer shows through the X.
- A sticky `FormFooter` in a sheet or a docked dialog stands on the keyboard once, not twice, and
  is not pinned in a low window.
- `Sheet.Body` and `Dialog.Body` notice text that arrives later, so a keyboard can scroll it in
  Safari too.
- Find: `grep -rnE "(BottomSheet|Sheet\.?Content)" src`, and look at the classes on it, also on a
  later line.
- Do: a selector that counts on the choices being direct children of the surface
  (`[&>nav]:…`, `[data-slot="sheet-content"] > …`) goes one level deeper. On a `Sheet.Content` with
  a `Sheet.Header`, a `gap-*` or a `grid` of your own now also counts the X's row, which is 0px
  high, above the title: put it on an element inside instead. So does a `space-y-*`. A `p-*` of
  your own there moves the X in by as much: give the padding to the parts instead. A `pb-*` on a
  `BottomSheet` adds to the 1rem its choices keep below them.
- Do: a wrapper with `overflow-hidden` between a `Sheet.Content` and its `Sheet.Body` cuts the
  content off in a low window, where the sheet scrolls instead of the body: take it out.
- Check: open the longest sheet and the longest action list on a phone, scroll them, and turn the
  phone on its side.

```json aurora-entry
{
  "changes": [
    {
      "components": ["sheet", "popover", "list-query"],
      "look": "changed",
      "was": "In a window lower than 30rem the title and the footer of a sheet stayed pinned and left its content a strip of 25 to 65px.",
      "now": "The whole sheet scrolls there and only the X stays; a top or bottom sheet may take all but 1rem.",
      "keep": {
        "none": "accessibility",
        "why": "At 400 % zoom the content of a sheet could not be used."
      },
      "story": "components-overlays-sheet--short-window",
      "design": ["overlays"]
    },
    {
      "components": ["bottom-sheet"],
      "look": "changed",
      "was": "A list longer than the sheet took the title, the grabber and the X with it when it scrolled.",
      "now": "The list scrolls under the title; the title, the grabber and the X stay.",
      "keep": {
        "none": "defect",
        "why": "The named way out scrolled away."
      },
      "story": "components-overlays-bottomsheet--long-list",
      "design": ["overlays"]
    },
    {
      "components": ["bottom-sheet"],
      "look": "changed",
      "was": "From 640px of width the title and the X of a bottom sheet stood 4px further in than its choices.",
      "now": "They share the choices' inset, 20px, at every width.",
      "keep": {
        "css": [
          "[data-slot=\"sheet-content\"][data-slot][data-slot][data-preset=\"bottom-sheet\"][data-presentation=\"sheet\"] { --sheet-pad: 1.5rem; }",
          "[data-slot=\"sheet-content\"][data-slot][data-slot][data-preset=\"bottom-sheet\"][data-presentation=\"sheet\"] [data-slot=\"sheet-close-anchor\"] { --_sheet-close-end: 0.25rem; }"
        ]
      },
      "design": ["overlays"]
    },
    {
      "components": ["sheet"],
      "look": "changed",
      "was": "A phone's keyboard covered the footer and the last field of a sheet from the side.",
      "now": "The sheet ends where the keyboard starts.",
      "keep": {
        "none": "defect",
        "why": "The submit button lay under the keyboard."
      },
      "design": ["overlays"]
    },
    {
      "components": ["dialog", "sheet"],
      "look": "changed",
      "was": "Text that scrolled past the X showed through it.",
      "now": "Once the surface is scrolled, the X stands on its colour; in a sheet that scrolls as a whole it stays.",
      "keep": {
        "none": "defect",
        "why": "Two texts lay over each other."
      },
      "design": ["overlays"]
    },
    {
      "components": ["sheet"],
      "look": "changed",
      "was": "The title of a sheet from the top stood 16px lower than on the other sides.",
      "now": "It stands 24px below the edge on every side, clear of a status bar.",
      "keep": {
        "css": [
          "[data-slot=\"sheet-content\"][data-slot][data-slot][data-side=\"top\"] { --_sheet-top: max(env(safe-area-inset-top, 0px), 1rem); }"
        ]
      },
      "story": "components-overlays-sheet--states",
      "design": ["overlays"]
    },
    {
      "components": ["sheet"],
      "look": "changed",
      "was": "In a side sheet of size sm two buttons that did not fit one row stood ragged at the end, the act above the second.",
      "now": "The buttons fill the row; where two do not fit they stack, the act last.",
      "keep": {
        "css": [
          "[data-slot=\"sheet-content\"][data-slot][data-slot][data-presentation=\"sheet\"]:is([data-side=\"start\"], [data-side=\"end\"])[data-size=\"sm\"] [data-slot=\"sheet-footer\"] { flex-wrap: wrap-reverse; }",
          "[data-slot=\"sheet-content\"][data-slot][data-slot][data-presentation=\"sheet\"]:is([data-side=\"start\"], [data-side=\"end\"])[data-size=\"sm\"] [data-slot=\"sheet-footer\"]:not([data-equal]) > [data-button-size] { flex: 0 1 auto; }",
          "[data-slot=\"sheet-content\"][data-slot][data-slot][data-presentation=\"sheet\"]:is([data-side=\"start\"], [data-side=\"end\"])[data-size=\"sm\"] [data-slot=\"sheet-footer\"] > [data-button-size][data-variant=\"ghost\"] { background-color: transparent; }"
        ]
      },
      "story": "components-overlays-sheet--sizes",
      "design": ["overlays"]
    },
    {
      "components": ["sheet"],
      "look": "changed",
      "was": "A bottom sheet with a body and no footer left 16px more below its content, outside the part that scrolls.",
      "now": "The body scrolls to the sheet's edge.",
      "keep": {
        "css": [
          "[data-slot=\"sheet-content\"][data-slot][data-slot][data-side=\"bottom\"]:not([data-preset=\"bottom-sheet\"]):not(:has([data-slot=\"sheet-footer\"])) { padding-block-end: max(env(safe-area-inset-bottom), 1rem); }",
          "[data-slot=\"sheet-content\"][data-slot][data-slot][data-side=\"bottom\"]:not([data-preset=\"bottom-sheet\"]):not(:has([data-slot=\"sheet-footer\"])) [data-slot=\"sheet-body\"] { padding-block-end: var(--sheet-pad); }"
        ]
      },
      "design": ["overlays"]
    },
    {
      "components": ["popover"],
      "look": "changed",
      "was": "A popover shown as a sheet, with a body and no footer, left 16px below the part that scrolls.",
      "now": "The body scrolls to the sheet's edge.",
      "keep": {
        "none": "defect",
        "why": "Text was cut off above an empty strip."
      },
      "design": ["overlays"]
    },
    {
      "components": ["dialog"],
      "look": "changed",
      "was": "On a phone in a window lower than 30rem two buttons that did not fit one row stood with the act above Cancel, the other way round than in a tall window.",
      "now": "The act comes last there too.",
      "keep": {
        "css": [
          "[data-slot=\"dialog-content\"][data-slot][data-slot][data-short]:is([data-presentation=\"docked\"], [data-presentation=\"fullscreen\"]) [data-slot=\"dialog-footer\"] { flex-wrap: wrap-reverse; }"
        ]
      },
      "design": ["overlays"]
    },
    {
      "components": ["FormFooter", "sticky-action-bar"],
      "look": "changed",
      "was": "With a phone's keyboard open, a sticky form footer in a sheet or a docked dialog was lifted twice and stood in the middle of the form; in a window lower than 30rem it stayed pinned.",
      "now": "It stands on the keyboard once, and at the end of the content in a low window.",
      "keep": {
        "none": "defect",
        "why": "It covered the fields."
      },
      "design": ["overlays", "forms"]
    },
    {
      "components": ["overlay"],
      "look": "same",
      "why": "Two helpers the surfaces share: one notices content that arrives later, one marks a surface that is scrolled."
    }
  ]
}
```

# The buttons of a dialog stand side by side on a phone, and a long one fades

- `Dialog.Footer`, `Sheet.Footer`, and with them `ConfirmDialog` and a `Popover` shown as a sheet:
  docked or fullscreen, Cancel and the act share a row and fill it. Where the words do not fit, the
  act stands under Cancel. `overlayActions="stacked"` on `AuroraRoot`, or `layout="stacked"` on one
  `Dialog.Footer`, `Sheet.Footer` or `Popover.Footer`, gives each its own line as before.
- In a window under 30rem high a docked `Sheet` has the row under either setting, as a `Dialog` had.
- Two `equal` buttons of a docked footer share the row at one width; they stood on a line each.
- While the contents of a `Dialog.Body` or `Sheet.Body` go on under the header or the footer, they
  fade towards it; the hairline there is gone. `overlayScrollEdge="line"` on `AuroraRoot`, or
  `scrollEdge="line"` on one `Dialog.Content` or `Sheet.Content`, draws it as before, `both` draws the two.
  A `DropdownMenu` or `RowActionsMenu` shown as a sheet fades under its title likewise.
  With `data-aurora-pinned="line"` on the root, set `overlayScrollEdge="line"` too: a Body does not follow the bars.
- A sticky head of your own inside such a Body: give it `data-pinned-under` and the `stuck` action, or it
  fades with the rows. The heads of `EntityList` and `Table` need nothing.
- Find: `grep -rnE -A12 "<(Dialog|Sheet|Popover)\.?Footer" src` for a class on the footer or on its buttons;
  `grep -rnE "(dialog|sheet|popover)-footer" src tests` for styles and tests that reach into one;
  `grep -rnE "sticky[^\"']*top-|top-[^\"']*sticky|position: *sticky" src` for a sticky head of your own in a dialog.
- Decide: a footer that you made a grid or a column keeps your layout and your widths.
- Do: take out classes and rules of your own that put these buttons in a row on a phone.
- A browser test on a touch phone that opens a question from a bar at the lower edge and answers it at once: Cancel
  now stands where the finger was, and a second tap there within 700 ms counts as a double tap, as before. Let the
  test wait that long.
- Check: one dialog with two buttons at 390px and at 320px, and a long form scrolled to its middle,
  Light and Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["dialog", "sheet", "confirm-dialog", "popover"],
      "look": "changed",
      "was": "On a phone the actions of a docked dialog or sheet stood on a line each, the act at the bottom.",
      "now": "They stand side by side and fill the row; where the words do not fit, the act stands under Cancel.",
      "keep": {
        "prop": {
          "component": "AuroraRoot",
          "name": "overlayActions",
          "value": "stacked"
        }
      },
      "story": "components-overlays-dialog--phone-footer",
      "design": ["overlays", "buttons"]
    },
    {
      "components": ["sheet", "popover"],
      "look": "changed",
      "was": "In a low phone window the actions of a docked sheet stood on a line each.",
      "now": "They share a row, as in a dialog there, whatever the layout.",
      "keep": {
        "css": "[data-slot=\"sheet-content\"][data-slot][data-short][data-presentation=\"docked\"] [data-slot=\"sheet-footer\"] { flex-flow: column nowrap; }"
      },
      "design": ["overlays"]
    },
    {
      "components": [
        "dialog",
        "sheet",
        "confirm-dialog",
        "bottom-sheet",
        "popover",
        "dropdown-menu",
        "entity-row",
        "overlay"
      ],
      "look": "changed",
      "was": "While contents went on under the header or the footer of a dialog or sheet, a hairline stood there.",
      "now": "The contents fade towards it, and nothing is faded where they end.",
      "keep": {
        "prop": {
          "component": "AuroraRoot",
          "name": "overlayScrollEdge",
          "value": "line"
        }
      },
      "story": "components-overlays-dialog--scroll-edges",
      "design": ["overlays"]
    },
    {
      "components": ["_shared", "aurora-root"],
      "look": "same",
      "why": "The context carries the app's two choices; nothing is drawn there."
    }
  ]
}
```

# The buttons of a dialog stand side by side on a phone, and a long one fades

- `Dialog.Footer`, `Sheet.Footer`, and with them `ConfirmDialog` and a `Popover` shown as a sheet:
  docked or fullscreen, Cancel and the act share a row and fill it. Where the words do not fit, the
  act stands under Cancel. `overlayActions="stacked"` on `AuroraRoot`, or `layout="stacked"` on one
  footer, gives each its own line as before.
- While the contents of a `Dialog.Body` or `Sheet.Body` go on under the header or the footer, they
  fade towards it; the hairline there is gone. `overlayScrollEdge="line"` on `AuroraRoot`, or
  `scrollEdge="line"` on one `Dialog.Content` or `Sheet.Content`, draws it as before, `both` draws the two.
- Find: `grep -rnE "(Dialog|Sheet)\.Footer[^>]*(flex-|w-full|class)|(dialog|sheet)-footer" src`.
- Do: take out classes and rules of your own that put these buttons in a row on a phone.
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
      "components": [
        "dialog",
        "sheet",
        "confirm-dialog",
        "bottom-sheet",
        "popover",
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
    }
  ]
}
```

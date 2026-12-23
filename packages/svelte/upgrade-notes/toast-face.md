# Toasts show their tone in a panel

- Toasts look different by default: the tone fills the start of the toast. `toastFace` on
  `AuroraRoot` picks `panel` (default), `tint` or `quiet` for the app, `face` on `Toaster` for
  one toaster.
- Find: `grep -rnE "<AuroraRoot|<Toaster|data-icon" src`.
- Decide: `<AuroraRoot toastFace="tint">` brings the former look back for the whole app, with
  the glyph now centred in its tile.
- A typed toast with an action puts the action under the text at the usual toast width, so it
  is taller than before. App CSS on a toast's `[data-icon]` needs a look.
- Check: one toast of each tone, one with an action, and screenshot tests with a toast in them.

```json aurora-entry
{
  "changes": [
    {
      "components": ["toast"],
      "look": "changed",
      "was": "A typed toast stood on its tone's tint, with the icon in a small tile and the action beside the text.",
      "now": "It stands on the raised surface; the tone fills its start with a larger icon, and an action drops under the text where there is little room.",
      "keep": {
        "prop": { "component": "Toaster", "name": "face", "value": "tint" }
      },
      "story": "components-feedback-toast--faces",
      "design": ["status", "overlays"]
    },
    {
      "components": ["toast", "sonner"],
      "look": "changed",
      "was": "The icon of a toast hung at the start of its tile, and in forced colours an action had no edge.",
      "now": "The icon stands in the middle of its tile, and the action keeps an edge.",
      "keep": {
        "none": "defect",
        "why": "The icon was meant to be centred, and an action without an edge read as plain text."
      },
      "design": ["status"]
    },
    {
      "components": ["toast", "sonner"],
      "look": "changed",
      "was": "A pressed toast action shrank to .96.",
      "now": "It shrinks to .98, as every button does.",
      "keep": {
        "css": "[data-slot=\"toast-action\"] { --press-scale: 0.96; }"
      },
      "design": ["motion"]
    },
    {
      "components": ["_shared"],
      "look": "same",
      "why": "The context carries the app's toast face; nothing is drawn there."
    }
  ]
}
```

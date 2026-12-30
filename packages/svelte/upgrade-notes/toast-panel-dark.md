# In Dark a toast's panel and a confirm's badge are lighter than their surface

- The panel at the start of a toast (`face="panel"`, the default) takes its tone's tile instead of
  its tint. In Dark it was darker than the toast and read as a hole in it; in Light the two look
  nearly the same. The panel of a neutral or loading toast changes with them. `tint` and `quiet` draw what they drew.
- The round badge beside the title of a `ConfirmDialog` changes the same way.
- Find: `grep -rnE "data-icon|sev-[a-z]+-tint" src` for styles of your own on a toast's panel.
- Check: one toast of each tone and one confirm in Dark, and screenshot tests with a toast in them.

```json aurora-entry
{
  "changes": [
    {
      "components": ["toast", "sonner"],
      "look": "changed",
      "was": "The panel of a toast wore its tone's tint, which in Dark is darker than the toast itself.",
      "now": "It wears the tone's tile, a little lighter than the toast in Dark; in Light the two look nearly the same.",
      "keep": {
        "manual": "Add to a stylesheet of your own, in no layer: `[data-sonner-toaster][data-face=\"panel\"][data-face] [data-sonner-toast][data-styled=\"true\"][data-type=\"success\"] [data-icon] { background: var(--sev-success-tint); }`, and the same rule for the types `info`, `warning` (`--sev-warn-tint`) and `error` (`--sev-critical-tint`). A neutral or loading toast: the same rule without the `data-type` part, on `--neutral-tint`.",
        "find": "<Toaster\\b(?![^>]{0,2000}\\sface=(?:\"(?:tint|quiet)\"|'(?:tint|quiet)'|\\{\\s*[\"'`](?:tint|quiet)[\"'`]\\s*\\}))|\\bToaster\\s+as\\b|\\.Toaster\\b|[=(:?]\\s*\\{?\\s*Toaster\\b"
      },
      "story": "components-feedback-toast--faces",
      "design": ["status", "overlays"]
    },
    {
      "components": ["ConfirmDialog"],
      "look": "changed",
      "was": "The badge beside the title of a ConfirmDialog wore its tone's tint, in Dark darker than the dialog.",
      "now": "It wears the tone's tile, a little lighter than the dialog in Dark.",
      "keep": {
        "css": "[data-slot=\"confirm-dialog-badge\"] { --au-critical-tile: var(--au-critical-tint); --au-warn-tile: var(--au-warn-tint); --au-success-tile: var(--au-success-tint); }"
      },
      "story": "components-overlays-confirmdialog--playground",
      "design": ["overlays", "status"]
    }
  ]
}
```

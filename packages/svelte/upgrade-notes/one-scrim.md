# The page behind the AppShell drawer is dimmed again

- The backdrop of the drawer behind "More" had lost its colour: the page was blurred and not
  dimmed, and in a kiosk nothing happened to it. It is the scrim of every dialog now.
- A modal surface an app draws itself can take that scrim too: `data-overlay-scrim` on its
  backdrop, and `import "@aurora/svelte/overlay/overlay.css"` beside it (Foundations/Overlay, "A
  backdrop of your own").
- Find: `grep -rnE "bg-overlay-scrim|OVERLAY_SCRIM\b" src`.
- Decide: a form or a panel of your own over the page: replace the class with the attribute, so it
  matches the dialogs beside it. A viewer that shuts the page out keeps the class.
- Check: open the drawer on a phone, then a dialog. The page behind looks the same.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "The page behind the open drawer was blurred but not dimmed, and in a kiosk neither.",
      "now": "It lies under the same scrim as behind a dialog.",
      "keep": {
        "none": "defect",
        "why": "The backdrop read a colour that had no value."
      },
      "design": ["overlays", "navigation"]
    },
    {
      "components": ["overlay"],
      "look": "same",
      "why": "Only a comment in its stylesheet and its page changed."
    }
  ]
}
```

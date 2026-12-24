# AppShell without a bottom bar shows its menu button only where it opens the drawer

- An `AppShell` without `bottomItems` kept the menu button in the top bar beside the rail and the
  sidebar (`navigation="auto"`, from 40rem), and a press on it did nothing. The button now shows
  below 40rem only, where it opens the drawer. `navigation="drawer"` keeps it at every width.
- Find: `grep -rn "app-shell-menu-button" src`.
- Do: drop a rule or a test of your own that hid the button in a wide window.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "Without `bottomItems` a menu button that did nothing stood in the top bar beside the rail and the sidebar.",
      "now": "The button shows only where it opens the drawer.",
      "keep": {
        "none": "defect",
        "why": "The button did nothing there."
      },
      "design": ["navigation"]
    }
  ]
}
```

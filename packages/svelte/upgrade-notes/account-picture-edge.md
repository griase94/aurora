# The account picture in the top bar ends on the page's edge with a mouse as well

- In `AppShell` a picture of 32 px in the `account` snippet ends on the text edge at every
  control height. It ended 2 px past it with a mouse; under a finger it stands where it stood.
- Find: `grep -rnE "app-shell-account" src`.
- Do: drop a margin of your own that made up for it.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "With a mouse the account picture in the top bar ended 2px past the edge of the page's text.",
      "now": "It ends on that edge at every control height.",
      "keep": {
        "css": "[data-slot=\"app-shell-account\"][data-slot] { margin-inline-end: -0.375rem; }"
      },
      "design": ["layout"]
    },
    {
      "components": ["actions"],
      "look": "same",
      "why": "The mark of a stuck part is read again after a resize; the part looks the same."
    }
  ]
}
```

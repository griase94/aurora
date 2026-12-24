# The toast preview no longer slows its page

- `ToastSpecimen` marks the root element while it is on a page, instead of asking the body for itself. The other Toasters stay hidden beside it as before.

```json aurora-entry
{
  "silent": true,
  "changes": [
    {
      "components": ["toast"],
      "look": "same",
      "why": "The preview hides the other Toasters through an attribute instead of `body:has(...)`; the same toasts are drawn."
    }
  ]
}
```

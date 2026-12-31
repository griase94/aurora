# FileField: the picker after the camera

- Choosing a file right after pressing the camera no longer opens the camera again.

```json aurora-entry
{
  "changes": [
    {
      "components": ["file-field"],
      "look": "same",
      "why": "Only which attributes the file input has at a press; no class or style changed."
    }
  ]
}
```

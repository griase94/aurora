# Tabs compiles without a warning

- The box around the strip, which only follows the pointer, says that it is presentational.

```json aurora-entry
{
  "silent": true,
  "changes": [
    {
      "components": ["tabs"],
      "look": "same",
      "why": "The box around the strip has role=\"presentation\"; no class or style changed."
    }
  ]
}
```

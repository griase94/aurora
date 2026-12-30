# A Textarea keeps the rows it is given

- `rows` set no height where the browser sizes a field to its content (Chrome, Edge, newer Safari): a `Textarea` with `rows={8}` was as low as one with two and only grew
  with its text. It starts at its rows now, and grows from there. Up to two rows nothing changes (80 px is the least height; two rows at `size="xl"` are 85 px).
- Check: every `rows` of three or more. Where the low field was right, take the `rows` out.

```json aurora-entry
{
  "changes": [
    {
      "components": ["textarea"],
      "look": "changed",
      "was": "A Textarea was 80 px tall whatever its rows said, in every browser that sizes a field to its content.",
      "now": "It starts as tall as its rows.",
      "why": "The rows say how much text is expected.",
      "keep": {
        "manual": "Take `rows` out where the low field was right. For every one of them, in a stylesheet of the app, outside its layers: [data-slot=\"textarea-input\"] { min-height: 5rem; } [data-slot=\"textarea-input\"][readonly] { min-height: calc(5rem * var(--au-readonly-box, 1)); }",
        "find": "<Textarea\\b"
      },
      "design": ["fields", "forms"]
    }
  ]
}
```

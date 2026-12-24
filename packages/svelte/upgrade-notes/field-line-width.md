# Sentences of a field are at most 80 letters wide

- The description, the hint and the error of a field, and the description of a `Fieldset` section, are at most 60ch wide,
  about 80 letters a line. They were 70ch, about 92 letters, which is hard to read back to the start of the next line.
  - Only a field wider than about 480 px shows it. A hint of one line in a wide field keeps the field's width.
  - Keep the wide lines: `--au-field-line-width: 70ch` on the root of the app.
- Check: long descriptions of sections on a wide screen. Some take a row more.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "field",
        "field-group",
        "fieldset",
        "list-query",
        "postcode-city"
      ],
      "look": "changed",
      "was": "A sentence under a field or a section's heading ran to about 92 letters a line.",
      "now": "It wraps after about 80.",
      "why": "Longer lines are hard to follow back to the start of the next one.",
      "keep": {
        "css": ":root { --au-field-line-width: 70ch; }"
      },
      "design": ["fields", "forms"]
    }
  ]
}
```

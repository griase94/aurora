# Generated token CSS marks the old names

- `renderTokensCss` ends every line that declares an old name in `/* old */`. No name and no value changes. An app that keeps the output in its repository and compares it in a test sees a difference until it writes the file again.
- Find: `grep -rn "renderTokensCss" --include="*.ts" --include="*.js" --include="*.mjs" --exclude-dir=node_modules .`; no match means there is nothing to do.
- Do: run the app's own script that writes the file, and commit the result.
- Check: the difference holds only `/* old */` comments.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens"],
      "look": "same",
      "why": "The lines of the old names end in a comment; every name and every value is the same."
    }
  ],
  "regenerate": ["brand-css"]
}
```

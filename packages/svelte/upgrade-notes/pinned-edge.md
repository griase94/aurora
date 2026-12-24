# A pinned bar may end with a line (`data-aurora-pinned`)

- Every bar that stays while content runs under it fades as before. `data-aurora-pinned="line"` on the root, or on any element around a bar, ends it with a hairline instead, drawn only while something is beneath. `custom` takes your own `--au-pinned-fade` and `--au-pinned-line`.
- `--au-pinned-fade` has a value on the root now (24px). A value of your own on any element wins as before; one you read with a fallback (`var(--au-pinned-fade, …)`) finds the root's value instead of the fallback.
- Find: `grep -rnE "au-pinned-fade|pinned-fade-(above|below)" src`.
- Do: nothing. A bar of yours that draws a line of its own on top of these classes can take `line` and drop it.
- Check: nothing changes until the attribute is set.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell", "styles", "table", "tokens"],
      "look": "same",
      "why": "The default is the fade every bar has today; the line is drawn only where an app asks for it."
    }
  ]
}
```

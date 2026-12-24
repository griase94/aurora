# The current row of a table wears the ground of a chosen thing

- The row a table marks with `data-current` was tinted with the brand's tint, the current navigation entry and a chosen option
  with the tint of a chosen thing. In a brand made from a grey the brand's tint is the very grey a row takes under a pointer, so
  nobody could see which row was the current one. `--au-current-fill` and `--au-current-ink` follow the chosen ones now
  (`--au-selected-tint`, `--au-selected-text`).
- In the default brand the row turns from a cool pink to a warm one in Light (`#fee6f4`, now `#ffe5eb`), as light as before. In
  Dark it does not change.
- An app that reads `--au-current-fill` or the class `bg-current-fill` for something of its own gets the same step. Find:
  `grep -rnE "au-current-(fill|ink)|current-(fill|ink)" src`.
- Check: a table with a current row, beside a row under the pointer.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens", "table"],
      "look": "changed",
      "was": "The current row had the brand's tint, in a grey brand the same grey as a row under a pointer.",
      "now": "It has the ground of a chosen thing, like the current navigation entry.",
      "keep": {
        "css": ":is(:root, [data-aurora-brand], [data-theme]) { --au-current-fill: var(--au-primary-tint); --au-current-ink: var(--au-primary-on-tint); }"
      },
      "story": "components-data-display-table--states",
      "design": ["lists", "colour"]
    }
  ]
}
```

# A pinned bar may end with a line (`data-aurora-pinned`)

- Every bar that stays while content runs under it fades as before. `data-aurora-pinned="line"` on the root, or on any element around a bar, ends it with a hairline instead, drawn only while something is beneath. `custom` takes your own `--au-pinned-fade` or, with the fade at 0, your own `--au-pinned-line`, a percentage.
- `--au-pinned-fade` is a registered length now. A value of your own wins as before, and a bare `0` counts as `0px`.
- An app that has set it to `0px` itself loses two fades that ignored it: the short one under the top bar in `frame="sheet"` and `"tone"`, and the one round the raised centre action over the bottom bar.
- Find: `grep -rnE "au-pinned-fade|pinned-fade-(above|below)" src`.
- Do: nothing, unless you set `--au-pinned-fade` to 0: then put `data-aurora-pinned="line"` on the root in its place, or set `--au-app-shell-edge-fade` and a fade again. A bar of yours that draws a line of its own on top of these classes shows two with `line`: drop yours.
- Check: until the attribute is set only the two fades above can go, and in forced colours a Table's stuck head has an edge instead of a fade.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "app-shell",
        "bottom-nav",
        "entity-row",
        "list-toolbar",
        "styles",
        "table",
        "tokens"
      ],
      "look": "same",
      "why": "The default is the fade every bar has today; the line is drawn only where an app asks for it."
    }
  ]
}
```

# The screen check names old token names

- `check-screen.mjs` of the skill `aurora-building-screens` has a new finding to review, `old-token`: one per file that reads a token by a name from before the `--au-` ones (`var(--muted-foreground)`, `text-(--ring)`), with the name that replaces it and the lines. The old names still work; a later release removes them. It is no error, so the script's exit code does not change.
- Find: `pnpm exec aurora-skills check-screen src`.
- Decide/Do: write the new name. Leave an old one where the app sets that property itself, in this file or in another, and say so on the line before: `<!-- aurora-check-ignore old-token: <reason> -->` in markup, `/* aurora-check-ignore old-token: <reason> */` in CSS.
- Check: the same command names no file you wanted to move.

```json aurora-entry
{ "skills": true }
```

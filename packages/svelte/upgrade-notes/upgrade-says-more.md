# `aurora-upgrade` names what still hides a new look, what the app's code has to change, and a part that does not build

- `take <id>` ends with "May hold the new look back": an older look the app keeps, or a value of the app's own, that the library asks before the one the new look works with. There the new look does not show. The command then exits 1; `check` stays as it is.
- `apply` and `check` list places of the app's own code that a change of behaviour reaches, as `<note>.do1` with file and line, and values that a kept look cannot see because the app's markup sets them further in. An app at rest can so get a red `check` once after this upgrade.
- `check` builds the parts of Aurora the app uses with the app's own Svelte and names the one that does not build.
- A look of a toast's panel, a generated brand, a chip row with `bleed` or a field with `width` is asked about only where the app has a place for it, and pages under `.aurora/` count for nothing.
- An app that keeps the old error mark of a smart field (`heading-rank.3`): `apply` brings back its place as well as its size, on a phone too.
- Find: `pnpm exec aurora-upgrade check`.
- Do: go through the lines it gives, then `pnpm exec aurora-upgrade done <id>`.
- Check: `pnpm exec aurora-upgrade check` exits 0.

```json aurora-entry
{ "skills": true }
```

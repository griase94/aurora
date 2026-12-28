# The upgrading skill searches wider than a note's own command

- `aurora-upgrading`: for each upgrade note the agent also looks for wrappers of the app's own that set the hook the note names, for markup that stands in for a part, and for tests that read an old name out of a source file.
- Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills.
- Check: `pnpm exec aurora-skills --check` exits 0.

```json aurora-entry
{ "skills": true }
```

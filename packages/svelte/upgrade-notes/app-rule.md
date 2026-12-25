# A small rule leads agents to the Aurora skills

- `pnpm exec aurora-skills` also writes `.claude/rules/aurora-screens.md`. Claude Code reads it when an agent opens a `.svelte` file, so the agent opens the matching Aurora skill before it edits. It is kept up to date and checked like the skills. With `--dir` naming another folder than `.claude/skills`, no rule is written.
- `check-screen` lists a workaround that names a gap (`aurora-workaround: …; gap <slug>`) when `.aurora/gaps/` has no such record (`workaround-gap`, for review; the exit code stays as it was).
- After a bump the command names the skills whose text changed: an agent that has one of them open reads it again before it goes on.
- Find: `ls .claude/rules/aurora-screens.md`. A file of your own by that name stops the install: rename it first.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit `.claude/skills` and `.claude/rules`. Keep the app's formatter off the new file as well.
- Check: `pnpm exec aurora-skills --check` exits 0.

```json aurora-entry
{ "skills": true }
```

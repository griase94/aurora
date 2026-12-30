# The skill for screens says when a table's rows only read

- `aurora-building-screens` tells an agent to set `rowUse="read"` on a `Table.Root` whose rows hold nothing to press, and when to leave the default. Nothing in your app changes by itself.
- Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills.

```json aurora-entry
{ "skills": true }
```

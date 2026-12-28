# Two new skills: report a gap, review a screen

- The package ships the skills `aurora-reporting-gaps` and `aurora-reviewing-screens` and the command `pnpm exec aurora-skills gap`. What the library lacks now goes through one flow: a private record in `.aurora/gaps/`, a neutral draft, a page for a person, and that person files it. `aurora-building-screens` and `aurora-upgrading` send a shortfall there before a workaround is written.
- Find: `grep -rn "aurora-workaround" src`, and the app's own register or skill for library gaps, if it kept one.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills. Open entries of a register of the app's own can become records with `pnpm exec aurora-skills gap new <slug> --kind <kind>`; nothing forces it. An app with a skill of its own for reporting gaps retires it, or two skills answer the same request. A workaround comment now reads `aurora-workaround: <what>; gap <slug> or the issue's address; remove when it ships`; existing comments keep working.
- Check: `pnpm exec aurora-skills --check` exits 0, and `pnpm exec aurora-skills gap status` lists the records.

```json aurora-entry
{ "skills": true }
```

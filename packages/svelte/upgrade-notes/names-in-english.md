# New names in code are English

- `aurora-building-screens` now says that the names a task adds (ids, keys, parameters, variants, files, tests) are English, as Aurora's own are, whatever language the screen speaks, and `aurora-reviewing-screens` checks it. The names an app already has stay, and an app's own notes on naming win. The charter has the rule for the library as R-NAMES-2. No component changed.
- Find: nothing to look for. An app that names things in another language on purpose looks at its `AGENTS.md` or `CLAUDE.md`.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills. When the app's domain words are to stay in its own language, write one line about it into those notes; without it, agents name new things in English beside them.
- Check: `pnpm exec aurora-skills --check` exits 0.

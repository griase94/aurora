# `aurora-skills component` prints the import, the props and an example

- One component's card now also has its import line, every prop with the values it takes and its default, the parts of a compound with the props of each, the deprecated props with what replaces them, and one example. `--json` has every description in full. The packaged `llms.txt` has one line per component and no more links to pages that are only on the docs site. The two rules in `llms.txt` and `kit.json` that spoke for one app (the language of its words, the name of its brand colour) speak for any app now.
- Find: `grep -rn "kit.json" CLAUDE.md AGENTS.md .claude --include="*.md" --exclude-dir="aurora-*"` for instructions of the app's own that send an agent into the file by hand.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills. An instruction the grep finds names the command instead: the file is large, and the card has what a call site needs.
- Check: `pnpm exec aurora-skills component Button` prints a line that starts with "Import:".

```json aurora-entry
{ "skills": true }
```

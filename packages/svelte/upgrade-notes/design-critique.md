# A changed screen is looked at by someone who did not build it

- The app skills ask for an independent design critique once per change that people see. `aurora-building-screens`: before a screen goes to the person who decides on it, or the change is handed over, a fresh agent gets the pictures (390, 1440 and 3440 px, Light and Dark), the list of changed files and one sentence on what a person does there, and reviews them with `aurora-reviewing-screens`. `aurora-reviewing-screens`: the pictures come before the code, the phone first. `aurora-upgrading`: the touched screens are pictured before and after the bump, and someone who did not do the upgrade says for each pair that differs whether it is better, equal or worse.
- A new screen now starts with a few lines of words (whose question it answers, the one act, its states), a rework of a whole screen with a critique of what is there.
- Find: `grep -rniE "design review|critique" CLAUDE.md AGENTS.md .claude --include="*.md"` for a step of the app's own that asks for the same.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills. Where the app already has such a step, keep one: name it in the app's own instructions, so a change is not judged twice. No component changes.
- Check: `pnpm exec aurora-skills --check` exits 0.

```json aurora-entry
{ "skills": true }
```

# A skill for the app's look, and screens that start from a template

- The package ships the skill `aurora-theming`: how an app or one part of it looks is set through mode, density, a look axis or a brand, in that order, and never by restyling a component. `aurora-building-screens` starts a whole new screen from a shipped template when one fits (`pnpm exec aurora-templates list <words>`) and spells out the steps after the copy in a reference of its own. `aurora-reviewing-screens` holds a copied template against its manifest.
- Find: `grep -rn -E "data-field-style|border-color|!important" src`, the places where the app forces a look today; `grep -rn "aurora-template:" src`, the screens that came from a template.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills. Nothing else has to change. A forced look that a preset would give can move to the preset when the screen is next touched.
- Check: `pnpm exec aurora-skills --check` exits 0, and `.claude/skills/aurora-theming/SKILL.md` exists.

```json aurora-entry
{ "skills": true }
```

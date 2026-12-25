# The screen check finds basic parts an app draws itself, and paint over Aurora's

- The app skills say it as a rule: frame, navigation, lists, tables, fields, buttons, overlays, feedback, status, cards, meters and pickers are the library's; an app's own part puts them together for its subject. `check-screen` asks two more questions, neither of which changes the exit code. `hand-made-control` also finds a native `<button>` and `<table>` (not one with `role="presentation"`). `part-restyled` finds a part of Aurora's that gets another colour, border, radius, shadow, height, padding or type from outside: a class or a `style` on the component, a `!` class, or a CSS rule that reaches in through `data-slot` or a class the app put on the component.
- The skills look at a screen in five widths now: 390, 744 (a small tablet), 1024 (a large one), 1440 and 3440 px, and once at 320 px for sideways scroll.
- Find: `pnpm exec aurora-skills check-screen src`.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills. For each finding take the component, or the prop, density or look axis that gives the look, in a change of its own where people see the difference. When Aurora has none, that is a gap to report. Where the screen is right as it stands, say so on the line before: `<!-- aurora-check-ignore part-restyled: <reason> -->`.
- Check: the same command names no place you have not looked at. It does not see everything: a selector that reaches a part by its element (`.page button`) is found by eye.

```json aurora-entry
{ "skills": true }
```

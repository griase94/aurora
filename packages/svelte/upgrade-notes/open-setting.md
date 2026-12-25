# The theming skill marks a setting nobody has chosen yet

- `aurora-theming`: an app-wide setting that only stands in until the person has chosen gets the comment `aurora-open: <question>; other value: <value>`, and the agent's hand-back asks the question.
- Find: `grep -rn "provideAurora\|<AuroraRoot\|data-aurora-" src`, the app's settings.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills. Ask the person which of the app's settings nobody has really chosen, and put the comment beside those; the answer replaces it with the reason.
- Check: `grep -rn "aurora-open:" src` lists the choices that still wait for an answer.

```json aurora-entry
{ "skills": true }
```

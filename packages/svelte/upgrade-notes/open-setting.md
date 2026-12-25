# The theming skill marks a setting nobody has chosen yet

- `aurora-theming`: an app-wide setting that only stands in until the person has chosen gets the comment `aurora-open: <question>; other value: <value>`, and the agent's hand-back asks the question.
- Find: `grep -rn "provideAurora\|<AuroraRoot\|data-aurora-" src`, the app's settings.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills. Put the comment beside a setting that was taken for the time being.
- Check: `grep -rn "aurora-open:" src` lists the choices that still wait for an answer.

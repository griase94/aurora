# The screen check asks two more questions, and an app adds rules of its own

- `check-screen.mjs` of the skill `aurora-building-screens` has two new findings to review: `dialog-unsaved` (a dialog with a form closes on Esc, a press outside or Back: does what was typed survive?) and `field-narrow` (a form control that leaves the rest of its row empty). Neither changes the exit code. A finding now reads `path:line: <level> <id>: <what it found>. Do: <what to do>`; a script of the app's own that reads these lines looks for `Do:`.
- A rule of the app's own is one file in `.aurora/screen-rules/` with a bad and a good example; `check-screen` runs it beside Aurora's, `check-screen --rules` lists all of them, `check-screen --prove` runs each over its examples. A rule file that does not load ends the run with exit code 2 and is named in the last line.
- Find: `pnpm exec aurora-skills check-screen src`.
- Decide/Do: for `dialog-unsaved` make sure the text is there again on the next opening, or ask before closing; for `field-narrow` let the control fill its row. Where the screen is right as it stands, say so on the line before: `<!-- aurora-check-ignore dialog-unsaved: <reason> -->`. A mistake your reviews keep finding is worth a rule file: `references/checks.md` of the skill shows one.
- Check: the same command names no place you have not looked at.

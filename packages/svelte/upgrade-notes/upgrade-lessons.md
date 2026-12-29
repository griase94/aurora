# The skills say how to go on after the pin, and the screen check reads old token names in more apps

- `aurora-upgrading`: after the pin the agent reads the new version's text from the disk, every screen is compared in pictures (not only the touched ones), and settings marked `aurora-open:` are asked about.
- `check-screen` also reads the list of old token names in an app that installs only `@aurora/svelte`. Such an app used to get "old token names not checked" and can now see `old-token` findings. They are for review; the exit code does not change.
- `aurora-building-screens`: an input error gets no toast, not even beside the field's; what a person decided against a rule stands in a comment on the line before. `gap status` names the folder that goes with a settled gap.
- Find: `pnpm exec aurora-skills check-screen src`.
- Decide/Do: move an old token name to the one the finding gives, or leave it with `aurora-check-ignore old-token: <reason>` on the line before.
- Check: the same command names no file you wanted to move.

```json aurora-entry
{ "skills": true }
```

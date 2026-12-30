# Aurora's skills for apps

Agent skills that ship inside `@aurora/svelte` for the apps that use it, in the
[Agent Skills](https://agentskills.io/specification) format. An app installs the ones of its
pinned version into its own `.claude/skills/`:

```sh
pnpm exec aurora-skills            # copy them in (commit the folder)
pnpm exec aurora-skills --check    # CI: exit 1 when they are not this version's
```

`install.mjs` is that command. It also copies `aurora-screens.rule.md` into the app's `.claude/rules/`: Claude Code
reads such a file when an agent opens a `.svelte` file, and it names the skill to open. Every skill folder here is named `aurora-<name>`, and its
`evals/` folder (test prompts with graders, fixture apps under `files/`) is not shipped.

| Skill                                                         | Load it when you                                                                                 |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [aurora-building-screens](aurora-building-screens/SKILL.md)   | build or change a page, form, list, dialog, toast or layout in an app                            |
| [aurora-upgrading](aurora-upgrading/SKILL.md)                 | bump the app's Aurora version, or something broke right after a bump                             |
| [aurora-reviewing-screens](aurora-reviewing-screens/SKILL.md) | review or sign off a screen: findings with file, line, rule, and whose it is                     |
| [aurora-reporting-gaps](aurora-reporting-gaps/SKILL.md)       | find the library lacking something: a private note, a neutral draft, a page for the person       |
| [aurora-learning](aurora-learning/SKILL.md)                   | write down in one sentence what an app taught, or ask what other apps' lessons mean for this one |
| [aurora-theming](aurora-theming/SKILL.md)                     | change how the app or one part of it looks: mode, density, a look axis, a brand                  |

## Maintaining them

- These skills are written for an app's repository: paths in them are the app's
  (`src/`, `node_modules/@aurora/svelte/…`, `.claude/skills/…`), never this repository's.
- A release that changes what an app must do (a codemod, a behaviour change no type check
  catches, a new screen rule) adds an upgrade note or updates the screen rules in the same pull
  request. An upgrade note is a file of its own, `packages/svelte/upgrade-notes/<slug>.md`,
  never a version heading in `aurora-upgrading/references/known-changes.md`: the pack writes the
  notes into that file under the version that released them.
- `scripts/skills.test.ts` holds them to the same format rules as `.claude/skills`;
  `tests/unit/aurora-skills.test.ts` tests the installer and the scripts.
- The same bin carries the skills' commands: `aurora-skills choose` and `component` (the
  catalogue), `check-screen`, `notes`, `gap`. A command lives in its skill's `scripts/` and is
  wired in `install.mjs`. A screen rule is a file of its own in
  `aurora-building-screens/scripts/rules/`, proven on the examples it carries.
- A skill that posts nothing by itself stays that way: whatever leaves an app for this public
  repository goes through `aurora-reporting-gaps`, on a person's yes for the text they saw, or
  after a second reader's review where that person set `"filing": "reviewed"` for the app.
- Nothing private: these files are published with every release.

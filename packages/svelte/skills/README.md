# Aurora's skills for apps

Agent skills that ship inside `@aurora/svelte` for the apps that use it, in the
[Agent Skills](https://agentskills.io/specification) format. An app installs the ones of its
pinned version into its own `.claude/skills/`:

```sh
pnpm exec aurora-skills            # copy them in (commit the folder)
pnpm exec aurora-skills --check    # CI: exit 1 when they are not this version's
```

`install.mjs` is that command. Every skill folder here is named `aurora-<name>`, and its
`evals/` folder (test prompts with graders, fixture apps under `files/`) is not shipped.

| Skill                                                       | Load it when you                                                              |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [aurora-building-screens](aurora-building-screens/SKILL.md) | build, change or review a page, form, list, dialog, toast or layout in an app |
| [aurora-upgrading](aurora-upgrading/SKILL.md)               | bump the app's Aurora version, or something broke right after a bump          |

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
- Nothing private: these files are published with every release.

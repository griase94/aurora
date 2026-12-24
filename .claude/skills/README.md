# Aurora agent skills

Procedures for agents (and people) working on Aurora itself: its components and its two docs sites,
**Aurora Atlas**, the showroom at `/`, and the **Aurora Handbook**, the Storybook reference at
`/handbook/`. Each skill is a folder in the [Agent Skills](https://agentskills.io/specification)
format: a short, rule-first `SKILL.md`, worked examples and longer material in
`references/`, test prompts in `evals/`.

## Index

| Skill                                                             | Load it when you                                                                         |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [building-components](building-components/SKILL.md)               | add or change a component, its props or exports, or read `kit:api` output                |
| [writing-handbook-pages](writing-handbook-pages/SKILL.md)         | write or review stories, MDX component pages, doc blocks, tags, a11y parameters          |
| [writing-agent-ready-docs](writing-agent-ready-docs/SKILL.md)     | change `llms.txt`, `kit.json`, the per-component Markdown, examples or install facts     |
| [building-atlas-specimens](building-atlas-specimens/SKILL.md)     | write specimens or change the Atlas stage, frames, scale, wall or pages                  |
| [shipping-the-docs-site](shipping-the-docs-site/SKILL.md)         | change caching, budgets, fonts, data loading, the Storybook version, or measure the site |
| [release](release/SKILL.md)                                       | label or merge a pull request, handle a release run, roll back, or deprecate a name      |
| [changing-a-rule](changing-a-rule/SKILL.md)                       | add or change a charter rule or any convention apps or components must follow            |
| [reviewing-library-prs](reviewing-library-prs/SKILL.md)           | review an Aurora pull request before merge, or before marking your own ready             |
| [triaging-issues](triaging-issues/SKILL.md)                       | triage the open issues, build the maintainer's queue page, or start an issue from it     |
| [taking-an-issue-to-release](taking-an-issue-to-release/SKILL.md) | build an issue (request, change, defect, refinement) through to its release              |
| [maintaining-skills](maintaining-skills/SKILL.md)                 | fix a skill that misled an agent: an `area:skills` issue or a `Skill notes:` line        |
| [grooming-learnings](grooming-learnings/SKILL.md)                 | carry what several apps learned into the library and back to every app                   |

## How skills relate to AGENTS.md

`AGENTS.md` at the repository root holds what every task needs: commands, layout, merge and
public-safety rules. A skill holds one kind of task in depth and is read only when the task
is that kind. Neither repeats the other; a skill links to `AGENTS.md` or to another skill
instead. A path in a skill's text is written from the repository root; a Markdown link is
relative to the file it is in. Agents that load skills on
their own match a task against each skill's `description`; any other agent reads the
`SKILL.md` it needs from this index.

## Maintaining the skills

- **A pull request that changes a convention updates the skill that states it, in the same
  pull request.** A skill that is wrong is worse than none: agents follow it with confidence.
- Every command, path and identifier in a skill exists in the repository. Every rule that is
  not just "this repository does it so" names its primary source in the skill's `## Sources`
  list. Nothing private: the repository is public.
- Keep `SKILL.md` under about 150 lines: rules first, `## Check your work` with the exact
  commands and what green looks like, `## Sources` last. No history, no dates that go stale,
  no counts of what exists.
- `scripts/skills.test.ts` checks the frontmatter with a strict YAML parser, the length, the
  relative links, this index and the Skills list in `AGENTS.md`, and every repository path
  and package script a skill names
  (`pnpm test:fast scripts/skills.test.ts`).
- Each skill's `evals/` folder holds test prompts with an expected outcome and grading
  criteria, written in the case format of Claude Code's plugin evals (`case.yaml`,
  `prompt.md`, `graders/*.md`). They are not wired to run: the skills are not packaged as a
  plugin, and the cases need this repository's tree, not the empty workspace an eval run
  starts in. Until they are, use them by hand: when a rule changes, give a fresh agent the
  prompt in this repository with and without the skill, and hold both answers against the
  graders. A record of a skill that misled an agent is reproduced with the skill as it is
  (`maintaining-skills`).

## When a skill misleads

An agent that was misled by a skill writes one line into its pull request, outside the
Changelog: `Skill notes: <skill>: <what it said or missed> → <what was right>`. The review turns
the line into an issue labelled `area:skills`; `maintaining-skills` works that queue. No line
when nothing misled.

## Skills for apps

The skills an app's agents use (building and reviewing screens, upgrading, reporting what the
library lacks) ship in the package: `packages/svelte/skills/`, installed into an app by
`pnpm exec aurora-skills`.

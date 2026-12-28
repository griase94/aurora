---
name: maintaining-skills
description: >-
  Turns records of a skill that misled an agent into a fixed skill: collects the open issues labelled `area:skills`, reproduces each with a fresh agent, fixes the skill where the mistake starts, adds or sharpens an eval case, and proves the fix with a second cold run. Use when asked to maintain, review or improve the skills, when an `area:skills` issue is picked, after a pull request carried a `Skill notes:` line, or when a skill and the repository disagree.
---

# Maintaining the skills

A skill is wrong when an agent that followed it did the wrong thing. The **record** of that is
the evidence, and the fix is proven by a **cold run**: a fresh agent (a new session or a
subagent) that gets the task and the skill and nothing from your conversation, and now does the
right thing.

Two sets of skills: `.claude/skills/` for work on Aurora, and `packages/svelte/skills/` for
agents in apps. The second set ships in the package, so a change there is a release.

## The queue

One queue: the open issues labelled `area:skills` or `kind:skill`
(`gh issue list --state open --label area:skills`, then the same with `kind:skill`: the form
sets both, triage sets only the kind). Records reach it three ways:

- an agent in an app drafted one (kind `skill`) and its person filed it;
- a pull request carried a `Skill notes:` line and its review turned the line into an issue;
- a guard failed: a path, a command or a test a skill names is gone
  (`scripts/skills.test.ts`). Fix that directly; it needs no issue and no cold run.

Take the records the maintainer picked, or all of them when asked to maintain the skills.

## Per record

1. **Restate it** in four parts: the task, the line of the skill that was followed (quote it),
   what the agent did, what would have been right. A record that cannot be restated lacks
   information: draft the question for the issue and go on with the next record. Hold the
   quote against the skill as it stands: when the skill already says what the record calls
   right, say since when (`git log -S`), and expect step 2 to show no mistake. The sentence may
   stand in another skill than the record names: search both sets for its words.
2. **Reproduce it cold.** Take the nearest case in the skill's `evals/`, or write the case from
   the record first, with invented content: nothing of the reporter's project goes into a
   case. Give a fresh agent the prompt and the skill as it is, and note its model and effort: step
   6 uses the same, or a better reader passes for a better text. Where you cannot start an agent,
   hand the run over instead: the prompt, the skill's commit, model and effort, and what counts as
   right. The record stays open until somebody has run it, also when the skill already says it, and
   no skill text changes before that.
   Wrong outcome: reproduced. Right
   outcome twice: it does not reproduce; draft a comment for the issue with what the two
   runs did and propose closing it. The maintainer posts it or tells you to. A record about what
   a command did needs no cold run: run the command as the record says. The skill was right and
   the command wrong: the command is fixed, and the skill gets no warning that hides it.
3. **Find where the mistake starts**, cheapest place first:
   - the skill did not load. For work that opens a file, a rule in `.claude/rules/` names the skill (`paths:`,
     tested by `scripts/rules.test.ts`); in measured runs it did more than another wording of the `description`;
     for work in words, the list at the head of `AGENTS.md`. In apps the two are
     `packages/svelte/skills/aurora-screens.rule.md` and "Skills" in `packages/svelte/AGENTS.md`;
   - it loaded for a task that is not its own: the `description`;
   - a rule that is wrong, or reads two ways;
   - a case the skill does not cover, so the agent improvised;
   - a step without a clear end, so the agent stopped early or never stopped;
   - a script or command that fails, or prints something that misleads;
   - material the agent needed, kept in a reference its pointer did not make it open.
4. **Fix it there.** Replace the sentence that misled; a warning added at the end leaves the
   misleading sentence in place and makes the skill longer. Say what to do, with the reason,
   in the words the agent will meet in the task. Keep `SKILL.md` within its line limit by
   moving what only some tasks need into `references/`.
5. **Guard it.** Sharpen or add the eval case so that the old text fails its graders and the
   new text passes. Where a script can decide (a path, a command, a format), write a test
   instead: it runs on every pull request, an eval only when someone runs it.
6. **Run it cold again**, same prompt, same model and effort, fresh agent, fixed skill. Where
   a task of `scripts/agent-tasks.mjs` covers the record, use that one for both runs: a
   script then says whether the outcome is right (`tests/agent-tasks/README.md`). Right
   outcome: done. A small model that still trips where the one that does this work in practice
   does not is no reason for another rewrite: ask that one first. Wrong again: the cause is
   another one; go back to step 3, twice at most, then hand the record to the maintainer with
   what both attempts showed.

## One pull request per run

- The body lists each record: the issue, where the mistake started, what changed, and one line
  each for the cold run before and after. `Closes #<number>` per record; a record that came
  without an issue is named by where it came from.
- A run in which no record reproduced opens no pull request: the drafted comments are its
  result.
- Label `aurora:skip` when only `.claude/skills/` changed; `aurora:patch` when anything under
  `packages/` changed, with a `## Changelog` line for app developers ("the skill
  `<name>` now says …").
- A record that is really a missing component or a defect of the library or its tools is not fixed here:
  say which kind it is and hand it to `triaging-issues`. A record that asks for a new or
  changed rule goes through `changing-a-rule`.

## What a good skill here looks like

Rules first, each with its reason. Steps that end on something checkable. Every path, command
and identifier exists in the repository. One meaning in one place: a skill links to
`AGENTS.md` or another skill instead of repeating it. No history, no dates, no counts of what
exists. `.claude/skills/README.md` has the format and the index every new skill joins, and
`AGENTS.md` lists the skills by task.

## If this skill misled you

Add one line to the pull request:
`Skill notes: maintaining-skills: <what it said or missed> → <what was right>`. Write nothing
when nothing misled you.

## Check your work

```sh
pnpm test:fast scripts/skills.test.ts tests/unit/aurora-skills.test.ts   # exit 0
pnpm lint                                                                # exit 0
```

Then, per record, the pull request shows a wrong outcome before and a right one after. A fix
without that pair is a guess.

## Sources

- Agent Skills, the format: https://agentskills.io/specification
- Skill authoring best practices (descriptions, progressive disclosure, evaluation first):
  https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices

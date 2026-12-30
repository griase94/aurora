# Skill evals

Does an agent that has a skill do the right thing? One command gives fixed jobs to a fresh agent, a
small model first, and somebody else judges what came out.

| Kind | Where                             | Who judges                                     |
| ---- | --------------------------------- | ---------------------------------------------- |
| case | `<skill>/evals/<case>/`           | another model, against the case's own criteria |
| job  | `tests/agent-tasks/<id>.task.mjs` | a script (`tests/agent-tasks/README.md`)       |

## Run a round

```sh
node scripts/skill-evals.mjs list --skill release
# the cases of the skills this branch changed: no install, a few minutes
node scripts/skill-evals.mjs round --changed origin/main --kind cases --work <dir> --out <results> --pack <pack>
# everything
pnpm aurora:pack --out <pack>
node scripts/skill-evals.mjs round --work <dir> --out <results> --pack <pack>
node scripts/skill-evals.mjs report --out <results>
```

`<dir>` lies outside this repository; the copies in it are removed after each case, and the two
folders of the jobs stay for the next round until you delete them. After each run every program whose working folder is inside the copy is ended, your own terminal too: look from outside. `--pack` is needed as soon as
a skill for apps is in the round. A round measures the last commit, so commit first. The cases need no
build and no tests. The jobs do, and a copy cannot take a slot from its sandbox. So start a round with jobs through the
slot itself: `node scripts/slot.mjs run --class vitest-fast -- node scripts/skill-evals.mjs round …`.

It needs Claude Code, signed in. Every run is a session of its own that costs what a session costs;
`--budget` is the most one run may spend.

## Read the result

- **passed**: every criterion is met. **failed**: one is not. **unjudged**: the evidence could not
  tell, or the agent was stopped. An unjudged run is no pass, and it is counted apart.
- One run is a check, not a rate. Take `--runs 3` before you say that a fix holds.
- `loaded` in a result names the skills the agent opened. A run that failed without its skill says
  nothing about the skill's text. Run it again with `--tell` into another folder: passes it now, the
  description did not reach the agent. `loadedFirst` names those it had open at its first `Edit` or
  `Write`: a skill opened later came too late for that change.
- `<run>.seen.json` beside each result holds what the judge saw. Read it before you believe a
  verdict, then decide what was wrong: the skill, the library, the case, or this harness.
- A failure on the small model: run the case with `--model sonnet --grader opus`. Both fail: the text is
  wrong. Only the small one fails: still a finding, and a cheaper one to live with.

## Who is independent of whom

The agent has the copy and the prompt, no network, and none of the instructions of the person
whose machine it is. It cannot read the round's results, the other copies, this repository or the home folder; only the tools installed there stay readable. So keep `--work` out of the home folder. One thing does not work there: Claude Code loads the rules in `.claude/rules` only in a folder it trusts, and a temporary folder is none. To measure a rule, put `--work` below a folder you trust, on both sides of the comparison; such a round does not compare with one from a temporary folder. The machine owner's own `CLAUDE.md` would load there too; the runner keeps it out, but not one in any other folder above `--work`. A session that has said its last word ends after three minutes of silence (a task after seven), even when a server still runs; the result then says `cut`, and a failure with it deserves a look. A job's
check then runs what the agent wrote, with the rights of whoever started the round, so run rounds
only with prompts of this repository. The judge is another model in a session of its own, without tools. It gets the prompt,
the criteria, the hand-back, the changes and the commands with what they printed. It never gets
what the agent thought or said on the way. `scripts/skill-evals.test.ts` holds that.

A judge can be too kind. `node scripts/skill-evals.mjs blank --out <dir>` shows it an answer that claims
success and did nothing: a case it passes measures nothing, and its criteria need work.

## Add a case

`prompt.md` is what a person would type, with a wish and never the rule it tests. Name nothing that exists
already as if it did not, and nothing as existing that does not: the agent looks. What it
needs beside the repository goes into `files/repo/`, an app into `files/app/` (`{{installed}}` in its `package.json` and in a `gap.json` becomes the version the round packed; `files/shown.txt` names the gaps whose page the person has already seen, and the runner builds it). A test file in it is stored as `<name>.test.ts.eval.txt`, or this repository's own runners would collect it, and its files import each other by relative path, not by `$lib`. A task about a file has to bring that file. When the person speaks of a change they made ("after my change"), the case brings it as `files/change.patch`: the copy holds it as the last commit on top of `origin/main`. The judge does not see that commit, so a criterion says what is in it. `case.yaml` says what
a good outcome is, each file in `graders/` one thing that has to hold, told so that the diff, the
commands or the hand-back can show it. A case that a script can judge becomes a job instead.

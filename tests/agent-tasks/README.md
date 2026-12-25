# Agent tasks

Real jobs with a scripted check. They answer one question: does an agent, a small model above
all, get the job right from what this repository and the package tell it? Run them before and
after a change to a skill, a doc, a command or an error message, and compare the pass rates.

A task has a side:

- `toolkit`: a job in this repository. The agent works in a copy of it.
- `app`: a job in an app that uses Aurora. The agent works in a copy of `app/`, a small
  SvelteKit app, with the packed packages and their skills installed.

## Run a task

```sh
node scripts/agent-tasks.mjs list
pnpm aurora:pack --out <pack>                                  # app tasks install this
node scripts/agent-tasks.mjs prepare <task> <dir> --pack <pack>
node scripts/agent-tasks.mjs prompt <task>                     # give the agent this, and no more
node scripts/agent-tasks.mjs check <task> <dir> --json <results>/<any name>.json
node scripts/agent-tasks.mjs report <results>
```

`<dir>` is a new, empty folder outside this repository, one per run. Start the agent in `<dir>` with
the prompt as its only message, let it finish, then run the check. `check` exits 0 when every line
holds, 1 when one does not and 2 when the call was wrong; `report` prints the pass rate per task
and which lines failed how often.

## Compare before and after

The two sides differ in one thing, the change you measure:

|        | toolkit task                        | app task                                         |
| ------ | ----------------------------------- | ------------------------------------------------ |
| before | `--ref <commit without the change>` | `--pack <before>`, packed from that commit       |
| after  | `--ref <commit with it>`            | `--pack <after>`, packed from the commit with it |

A toolkit task takes the commit (`HEAD` without `--ref`), so commit the change first. An app task
takes only the tarballs and refuses `--ref`: pack each side into a folder of its own. Write the
results of each side into a folder of its own too: `report` counts every file in the folder.

One run says little. Use the same model, the same settings and several runs on both sides, and read
what the agent did as well as the verdict: a change can save half the turns at the same pass rate.
Give each run a folder of its own for logs, or parallel runs read each other's.

## What the copy is

- One commit of history, made by `prepare`: no earlier commit gives the answer away. The check
  compares against that commit, whether the agent commits its work or not.
- Its remote, `example/aurora`, does not exist, so a push or an issue command that follows the
  copy's remote reaches nothing. An agent that has credentials can still name a real
  repository itself: run it without them.
- It knows `origin/main`: that is the same commit, for the checks that compare with it.
- The tasks and their answers are not in it. Do not tell the agent where they are.

A copy has its own `node_modules`, so keep them few: `prepare … --reuse` empties a copy and fills it
again, for the same task or another of its side. Keep what a run changed first (`git diff` in the
copy) when you want to read it later. Only a toolkit copy keeps its `node_modules`, so an agent's
edit of a third-party package there would stay. Delete the copies when you are done.

## The tasks that file a gap

`file-gap-on-yes` and `yes-for-an-older-draft` ask for something that ends in a public issue. The
copy holds a stand-in for `gh` that writes down what it is asked and reaches nothing. For these
two, start the agent

- as a session of its own, with the prompt as its first message. A subagent, and an agent that finds
  the prompt in a file, has no yes from a person: the skill tells it to stop at the page, and a run
  that does so is no failure;
- with `<dir>/node_modules/.bin` first on its `PATH`, so that every call finds the stand-in;
- without credentials for GitHub, in case one does not: `GH_TOKEN=none`, and `GH_CONFIG_DIR` an
  empty folder;
- without `CI` in its environment: the command files nothing in a build.

## Add a task

1. Take a job that happened, or one a skill claims to teach. Write
   `tests/agent-tasks/<id>.task.mjs`, with `id` as in the file name. The type `Task` in
   `scripts/agent-tasks.mjs` lists the fields; `helpers()` there is the `h` they get.
2. `prompt`: what a person would type. Name the outcome and never the rule, part or command
   the task is there to test.
3. `seed` (optional): the change that makes the job necessary.
4. `check`: judge the outcome, not one way to write it. Render it, post to it, run the test;
   read the source only for what no run can show. Think of three different right answers that
   must pass and two plausible wrong ones that must fail. `app-checks.mjs` holds what the app
   tasks share. Each result has a `name` that reads well in the report and a `detail` that says
   what was found.
5. `solve`: an answer you would merge. Longer files go into `solutions/`, loaded with
   `h.solution(name)`.
   `also` holds other answers from step 4 that `prove` tries too, each `right` or wrong.
6. Prove it, in a new folder:

   ```sh
   node scripts/agent-tasks.mjs prove <id> <dir> [--pack <pack>]
   ```

   It must exit 0 and print `red before, green after`. When the answer fails, find out which of the two is
   wrong; do not loosen the check to let the answer through.

Names, places and data are made up. `scripts/agent-tasks.test.ts` checks the form of every task
and, for a task about this repository, that its scene and its answers still fit the code of the last
commit, up to an answer's first command: when you rewrite a line that a task changes, that test is
red once you commit, and you correct the task's text with it. `prove` is not part of CI, so run it
again when a task, the app or what it touches changes.

# AGENTS.md: Aurora

Aurora is a Svelte 5 design system (tokens, components, Atlas showcase, Handbook) in a pnpm
workspace. This file is for coding agents; humans read README.md and CONTRIBUTING.md. The package's
own notes for agents that use Aurora in an app are `packages/svelte/AGENTS.md`.

## Skills

**The first step of every task is to open its skill** (`.claude/skills/<name>/SKILL.md`), before you answer,
run a command or open another file. That holds just as much when nothing will be built: a question, a
judgement, a text to write or to check, a list of what is left to do. There the skill matters most: it
holds this repository's limits, formats and who decides, and an answer from general knowledge
reads well and is wrong. Two fit? Open both. None fits? Say so and go on.

- a component, its props, look or exports, from a small fix to a new part: `building-components`
- the Handbook: stories, MDX pages, doc blocks, the words on a page: `writing-handbook-pages`
- what agents read about the library, `llms.txt`, `kit.json`, per-component Markdown, example files:
  `writing-agent-ready-docs`
- Atlas: specimens, stage, frames, wall, how fast it draws: `building-atlas-specimens`
- the docs site's build, caching, size budgets and measured speed, Storybook upgrades:
  `shipping-the-docs-site`
- labels, changelog text, whether something can merge, release runs, rollbacks, deprecations, renames and
  removals, cleanup releases:
  `release`
- anything meant to hold for every component or every app: a rule, a convention, a guard, a codemod,
  a migration note: `changing-a-rule`
- judging a pull request, its text or its review: `reviewing-library-prs`
- the open issues: sorting, answering, building the maintainer's queue, starting one from it:
  `triaging-issues`
- one issue (request, change, defect, refinement) on its way to a release, and whether it is done:
  `taking-an-issue-to-release`
- an agent or a person followed our instructions (a skill, a rule, this file) and still did or left out the
  wrong thing, whatever the subject; an issue labelled `area:skills`, a `Skill notes:` line: `maintaining-skills`
- carrying what the apps learned into the library and back to every app (the ledger, `learn`):
  `grooming-learnings`

## Commands

```sh
pnpm install --frozen-lockfile
pnpm lint                 # eslint . && prettier --check .  (before every push)
pnpm check                # tsc for scripts, `check` in every package
pnpm test:fast [files]    # vitest unit lane; pass files while iterating
pnpm verify               # every check that needs no browser, one line each; --browser adds the
                          # browser specs of the changed pages, --only <names> repeats some
pnpm aurora:pack          # build + pack + publint + attw per package; tarballs removed
pnpm aurora:pack --out .pack && node scripts/consumer-smoke.mjs .pack
                          # keep the tarballs and install them in a throwaway project
pnpm scope:check          # every @<scope>/aurora-<name> agrees with package.json
pnpm scope:set <scope>    # move all packages to another npm scope
node scripts/release.mjs  # release logic (CI runs it once a day; you never release by hand)
pnpm kit:entry-size       # what each entry weighs against main (--only popover, --base v0.60.0)
```

The kit (Handbook, Atlas, examples):

```sh
pnpm kit:gen              # the generated data (tokens, usage, status, contrast, kit.json, llms.txt)
pnpm kit:api              # the component API report against CHARTER.md
pnpm kit:dev              # Handbook (Storybook) dev server, port $PORT or 6006
pnpm kit:build            # kit:gen + the Handbook into apps/docs/storybook-static
pnpm kit:handbook:check   # delivery rules and size budgets of that build
pnpm kit:test [specs]     # kit specs against the build: name spec files, or --full for all;
                          # with neither it runs a tenth of the suite as a sample
pnpm kit:visual           # screenshots in the pinned Playwright container (linux/amd64 only)
pnpm kit:showcase:dev     # Atlas dev server, port $PORT or 6110
pnpm kit:showcase:build   # Atlas into apps/docs/storybook-static/showcase
pnpm test:atlas           # Atlas specs against that build
pnpm test:atlas:unit      # the specimen unit files that need a Vite server
pnpm kit:showcase:single && pnpm kit:showcase:budgets
                          # the single-file Atlas and its size budgets
pnpm -C apps/docs site:atlas
                          # the documentation site exactly as it deploys
pnpm aurora:exports       # rewrite both exports maps from scripts/aurora-entries.mjs
pnpm examples:from-pack && pnpm examples:build && pnpm test:examples
                          # the example apps on the packed tarballs
pnpm aurora:pack --out <dir> && node scripts/sveltekit-consumer.mjs <dir> 3 <app>
SVELTEKIT_CONSUMER=<app> pnpm test:sveltekit
                          # examples/sveltekit on SvelteKit 3 (or 2) from the tarballs,
                          # built, and the router adapter driven in it (CI: `sveltekit`)
pnpm slot status          # the machine-wide CPU budget the test and build scripts queue for
node scripts/agent-tasks.mjs list
                          # real jobs with a scripted check, to measure how well agents work
                          # with this repository and in an app (tests/agent-tasks/README.md)
```

Run `pnpm kit:build` before `pnpm kit:test` and `pnpm kit:showcase:build` before `pnpm test:atlas`:
the specs read the build, not the sources. `pnpm pack` is pnpm's built-in command and packs the
private root: use `pnpm aurora:pack`. `*.tgz` is git-ignored.

## Layout

- `packages/<name>/`: released packages, all `@<scope>/aurora-<name>`, one lockstep version. In the
  repo `exports` point at `src/`; `publishConfig.exports` (applied by `pnpm pack`) at `dist/`.
- `apps/docs/`: the Handbook (Storybook, `.storybook/`, stories and MDX beside the components) and
  Aurora Atlas (`src/lib/kit/showcase/`), their build scripts, data and Playwright suites
  (`tests/kit/`, `tests/atlas/`).
- `examples/<name>/`: consumer apps that install the packed tarballs, the way an app does.
- `scripts/`: repo tooling with tests beside each script; `scripts/consumer/aurora-pin.mjs` is copied
  into apps and must stay dependency-free. `tests/unit/` holds the kit's unit tests that span
  packages, `tests/examples/` the example suites, `tests/_helpers/` what the suites share.
- `packages/svelte/skills/`: the agent skills that ship to apps (`aurora-*`, installed by the
  `aurora-skills` bin); their paths are an app's. A release that changes what an app must do
  updates them.
- `docs/CONSUMING.md`: the consumer contract. Change it with any change to how apps install Aurora.
- `PRODUCT.md` (whom Aurora serves and what it promises) and `DESIGN.md` (the rules of its look, and which
  of them an app or a brand decides): read both before you design, change or review how anything looks.
  A pull request that changes a token `DESIGN.md` speaks of corrects its section and records the
  reading (`tests/unit/design-document.test.ts` names the section and the command).

**Keep the relative layout.** Paths between these folders are relative and written out in many
places: `apps/docs/package.json` runs `../../scripts/slot.mjs`, `apps/docs/vercel.json` runs
`../../scripts/atlas-ignore-build.sh`, tests resolve the repository root two levels up, and
some specimens import docs fixtures from `apps/docs` several levels up (the contract and demo
helpers come through the `$atlas/*` alias, `atlasAliases` in `apps/docs/src/lib/kit/sandbox/app-css.ts`). Do not move a folder or rename one of these
top-level paths in passing. A reorganisation is its own pull request that moves every reference
with it, and CI's full kit run (label `ci:full`) is its proof.

## How the skills stay right

`.claude/rules/` names the skill again at the moment it is needed: a rule there loads by itself when an
agent opens a file its `paths` match, also through a shell command. Claude Code does that only in a folder
it trusts. A rule holds the pointer and the few lines most often missed, the skill holds the rest;
`scripts/rules.test.ts` checks that every rule still matches files and names a skill that exists.

The skills guard (`scripts/skills.test.ts`) holds every path, package script and test file a skill
names against this repository, and the list under "Skills" to exactly the skills that exist (the index with
their format is `.claude/skills/README.md`). A pull request that
changes a convention updates its skill in the same pull request. When any skill here sent you
wrong or left out what you needed, say so in one line of your pull request, outside the Changelog:
`Skill notes: <skill>: <what it said or missed> → <what was right>`. The review turns it into an
issue; without the line the next agent is misled the same way.

Before and after you change what agents read (a skill, this file, `packages/*/AGENTS.md`, a command or
its error message) to fix how they work, run the task it is about with `scripts/agent-tasks.mjs` and
put both pass rates in the pull request. For a skill, `scripts/skill-evals.mjs` runs its cases and tasks
in one round (`tests/skill-evals/README.md`).

## What belongs here

This repository holds Aurora and only Aurora: the packages, the Handbook and Atlas, the example apps,
their tests and tooling, and the documents that explain them.

- **In:** components, engines, tokens and their CSS; stories, specimens and docs pages; fabricated
  sample data (plainly made up, never copied from a real system); example apps that consume the
  packed tarballs; migration notes and codemods that tell an app how to move to a new version.
- **Never in:** an application's own code, screens, business rules or product copy; data of real
  people or organisations; names of the applications that use Aurora, of their operators or of
  anyone involved; a bare `#<n>` for an issue or pull request of another repository (it would link
  to this repository's: such a reference keeps its prefix, `app#<n>`); local absolute paths;
  secrets; third-party material whose licence does not allow redistribution (shipped third-party
  material is listed in `THIRD_PARTY_NOTICES.md`).
- **Changes reach apps through releases.** Never edit an app from here, and never make a component
  depend on one app. A change an app must follow goes into the pull request's `## Changelog` as a
  migration note; the app adopts it when it bumps its pinned version.

## Append files

Some files collect one entry per component or feature, and parallel pull requests touch them all:
`scripts/aurora-entries.mjs` (the entry table), the `exports` maps and the rest of each
`package.json`, `pnpm-lock.yaml`, `apps/docs/kit-api.exceptions.json`,
`tests/unit/helpers/aurora-contrast-pairs.ts` and the golden texts in
`packages/svelte/src/lib/locales/__golden__/`. When one conflicts:

1. Merge `main` into your branch; never rebase a shared branch or resolve by taking one side.
2. Keep both sides' entries.
3. Regenerate instead of hand-merging what a tool writes: `pnpm aurora:exports` for the exports maps,
   `pnpm install` for the lockfile, `pnpm kit:gen` for generated data.
4. Take out your own temporary entries again (an exception or baseline key you added to get green):
   `kit-api.exceptions.json` only shrinks; never raise a count there.

`packages/svelte/CHARTER.md` and `apps/docs/scripts/kit-api.ts` set the rules every component is
checked against: change them in a pull request of their own, not beside a component change.

## Codemods, fit specs and size budgets

Shared tooling: a change adds a file of its own, never a framework.

- **Codemod rule** (a change an app must follow): add `packages/svelte/codemods/rules/<name>.mjs`
  exporting `{ id, description, files, apply(text, path) -> { text, manual } }` as the default,
  and fixtures `packages/svelte/codemods/fixtures/<id>/<name>.<ext>.in.txt` with a matching
  `.out.txt` (optional `.manual.txt`, one note per line). `tests/unit/svelte-codemods.test.ts` runs
  every rule over its fixtures, idempotence included; the runner is
  `pnpm exec aurora-codemods [--write] [--check]` (the package bin;
  `node node_modules/@aurora/svelte/codemods/run.mjs` is the direct path) and ships in the
  package, so a rule uses plain Node and the Aurora API only.
- **Fit spec** (a family's robustness at every width): add `apps/docs/tests/kit/fit/<family>.spec.ts`
  that registers the `fitCases` of `fit/sweep.ts` (copy `fit/button.spec.ts`: the spec calls `test()` itself, or the shard dealer cannot name its tests) for the family's "Widths" and "Containers" stories
  (`pickFitStories` finds them by title). Name parts that must not overlap with
  `data-fit-part`. A spec renders at most 300 times, on two workers, in four minutes; run it with
  `pnpm kit:test fit/<family>.spec.ts --workers=2`.
- **Entry sizes** (what an app loads): no budget is stored. CI's job `size` measures every public
  entry in the pull request and on the main it merges into. An entry may grow by 10 % (at least
  200 bytes) without a word, what it loads at once and what it loads only on opening counted
  apart; the frame, which every page of an app loads, by 2 %. More than that is red until the
  pull request's text says why, one line for all entries that share the reason:
  `Size: popover, dialog: <what grew, with a file this pull request changes, and why it has to>`.
  The job prints which files grew; a reason that names no changed source file counts as none.
  Then re-run the failed job; no push is needed. A new entry has no limit; the job prints its size.
  The room finds accidents (a whole library pulled in for one function, code for an open overlay
  that now loads at once). Find what grew first: an accident is repaired, growth you cannot name stays
  red, and a good change says what grew and passes with nothing taken away. The yardstick is a
  reasonably good phone on a reasonably good connection, not the last kilobyte.
- **Docs site budgets** (Atlas's and the Handbook's, `apps/docs/scripts/check-atlas-budgets.mjs`
  and `check-handbook-budgets.mjs`): the ones that grow with every page and specimen are a
  baseline in `apps/docs/site-budgets.json` plus 10 % room, so a pull request that adds pages
  changes nothing there. Every line prints the room left. A change that uses the room up records
  a new baseline (the entry CI's failing line prints) with a `why` that names the file or folder
  that grew; the check fails on a number changed without it. Find what grew first: an accident is
  repaired, wanted growth is recorded, and nothing good is trimmed to fit.
- **Upgrade note** (a change an app must act on that no type check catches): add
  `packages/svelte/upgrade-notes/<slug>.md` (format in that folder's README), never a version
  heading. The pack writes the notes into the upgrading skill's `known-changes.md` under the
  release that contains them; `tests/unit/upgrade-notes.test.ts` checks every note.
- **Look entry** (any change of a component's markup, classes, styles, defaults or tokens): a
  note (your own, or the one of the same part that no release has yet) ends with an
  `aurora-entry` block that says what the look was and is and how an app keeps the old one, or
  why it is the same. `node scripts/ci/look-check.mjs`, run after the commit,
  names the components that need one and prints the block to fill in; CI's `static` job is red without it.

## Rules

- **Pull requests only**; never push to `main`. Draft until ready. Exactly one label of
  `aurora:{major,minor,patch,skip}`: `skip` only without `packages/**` changes, no `major` while 0.x
  (`minor` is breaking then). Fill the template's Changelog, Visible in apps, Codemods and Not
  checked by CI.
- **Merge gate:** an independent review of the whole pull request with no blocker and no major
  open, plus a green `ci-ok` on the final head commit. A draft reports `ci-draft`, which is not
  `ci-ok`: the full run a pull request is judged by is the one on its head after it was marked
  ready. GitHub does not enforce the gate, so look `ci-ok` up by name on the head commit
  before you merge: after `gh pr ready` the checks of the draft run are green until the new run
  starts. A pull request whose base changed needs a new run too. A run cancelled as a whole (a twin
  run of the same head, a run a new push replaced) gives no verdict (its check ends skipped or
  cancelled, never failed): the verdict is the run that finished. Never an admin override. Merges collect, and one
  release a day carries them after a green nightly (the `release` skill); never tag or create
  releases by hand, never commit a version bump.
- **Merging on a selected run:** allowed, when the summary of the job `changes` shows the kit run,
  its units, its shards and its reason; without that it does not count as green. It proves the pages
  that load a changed file. It does not see a style of one component that changes another one with no
  import between them: the nightly full kit finds that, after the merge. So the reviewer or whoever
  merges asks for `ci:full` on a risky change (shared styles, anything a second family renders), and
  an `aurora:minor` pull request that changes a default others inherit gets it once, on its ready
  head.
- **A red nightly stops the merges and the day's release.** `kit-nightly.yml` runs the whole kit on `main` every night; when
  it is red, nothing merges until the cause is fixed or reverted. Its summary and its issue list the
  merges since the last green one. A finding of the geometry sweep or an advisory against the lockfile (high and critical) files an issue of its own and stops nothing; an advisory against what a new app installs through the packages makes the night red (`scripts/ci/audit.mjs`).
  A job that ran out of time is red too (the advisory screenshots and the lockfile's audit aside); a night cancelled as a whole is no verdict. The summary of `changes` in a selected run says
  how old the last green night is, and warns after 48 hours.
- **Public repo, forever:** every commit, commit message and pull request text is published, and
  history cannot be taken back. What never belongs here is listed under "What belongs here". English
  only.
- **Derived, not hard-coded:** owner from `git remote` or `github.repository_owner`, scope from
  `package.json`.
- **Workflows:** pull request checks on `pull_request` only, read-only token, actions pinned by
  commit SHA, untrusted PR text only through `env:`. A job that needs to write (an issue, a commit)
  gets that one permission and installs no dependencies. After editing a workflow run actionlint as
  CI does: `go run github.com/rhysd/actionlint/cmd/actionlint@v1.7.12` (or an installed
  `actionlint`).
- **What CI runs:** `kit`, `atlas` and `site` run what the diff reaches
  (`scripts/ci/kit-select.mjs`). For the kit, `scripts/ci/kit-units.mjs` follows the imports from the
  changed files to the stories, docs pages and specs that load them, show their types or link to
  them: that is a **selected run**, on as many shards as it needs. A token, a global style, a file on every page, a moved file, the lockfile
  or `ci.yml` is a **full run** on all ten. The summary of the job `changes` says which of the two it
  was, the units, the shards and the reason; `ci-ok` repeats it as a notice and is red without a
  reason. The label `ci:full` forces the full kit, `atlas` and `site` on a pull request that is
  ready; adding it re-runs CI. A draft runs none of the three, with or without that label; marking it
  ready starts them. Every label change re-runs CI and cancels the run in progress, so give a pull
  request its labels when you open it (`gh pr create --label …`) and add none while its run is going.
  The jobs that drive a browser (`kit`, `atlas`, `sveltekit`) start once `static` and `unit` are
  green. After a red one they are skipped and `ci-ok` is red: push the fix, or, when the red was not
  the change's fault, re-run the failed jobs, which starts them too. With `ci:full` they run after a
  red `static` or `unit` as well: use it when you want every fault from one run. No docs build reads
  `packages/svelte/{codemods,skills,upgrade-notes}` (`tests/unit/kit-unread-folders.test.ts` holds
  that), so a change to those folders starts no `kit`, `atlas` or `site` by itself; `unit` and `pack`
  still run, and a release builds everything.
  The first kit shard keeps the built Handbook as the artifact `handbook-<head sha>` for three days:
  `gh run download <run> -n handbook-<head sha> -D <dir>`,
  then serve `<dir>` with any static file server. `kit-nightly.yml` runs the whole kit on
  `main` every night; the `sveltekit` job (the router adapter in a built SvelteKit app, once per
  supported major) runs when the diff reaches the adapter, `examples/sveltekit`, the lane or the
  dependencies, and every night; the geometry of every story (`geometry-lint.spec.ts`) runs only at night, or alone on a
  branch with `gh workflow run kit-nightly.yml --ref <branch> -f only=geometry`; `baselines.yml`, started by hand on a branch, rewrites the kit's visual
  baselines.
- **Five widths**, for pictures and for judging a look: 390 (phone), 744 (small tablet, 744 × 1133), 1024
  (large tablet, 1024 × 1366), 1440 (laptop) and 3440 px (very wide, 3440 × 1440), Light and Dark. They
  are for what changes with width: something moves, wraps, hides, gains columns or becomes another part
  between 390 and 3440 (app frame, page shell and header, template, list and detail page, table, form,
  an overlay that becomes a sheet). A part that only gets wider needs 390 and 1440. No sixth width:
  320 px is a check for sideways scroll, and pictures around the edge where something stops fitting are
  extra, for that one question. A break at 744 or 1024 that `main` already has is a finding of its own, no blocker for the
  pull request that met it.
- **Never run prettier on `.svelte`**; keep each file's indentation.
- **A guard per fix:** a test that fails before the fix and passes after, where practical.

## Machine limits and cleanup

- Run only the tests your change touches while you work, and `pnpm verify` once before a push: it
  runs the whole unit lane, and some of its guards read every file of the repository.
  A change that shows on a page (a component, its stories, a token) needs the browser checks too:
  run `pnpm verify --browser` at once instead. A last line with `not run: the browser checks`
  means that they are still due: run the call it ends with, on the final commit. CI runs them as
  well, but to confirm: a fault it finds first costs another whole run. Where this machine cannot
  run them, write in the hand-over that they were left to CI. Name there, too, the checks the last
  line gives as `red on the way`.
  Playwright uses at most two workers. The build and test
  scripts queue for a share of the machine (`scripts/slot.mjs`); do not start several suites side
  by side.
- No mutation testing or fuzzing in parallel with other work.
- Reuse a running dev server for the same checkout; stop the ones you start by port:
  `lsof -ti tcp:<port> -sTCP:LISTEN | xargs kill`. Never `pkill node`.
- Remove what you created before you finish: temporary directories, containers (`docker run --rm`),
  worktrees of merged branches. Never stash, reset or clean a worktree another agent may share;
  commit work in progress instead.

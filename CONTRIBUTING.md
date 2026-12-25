# Contributing to Aurora

## Before you open a pull request

**External contributions wait for the contributor licence agreement.** Aurora is dual-licensed
(AGPL-3.0-only and commercial), so every contribution needs a signed CLA. The CLA tool is not set up
yet; until it is, pull requests from outside the maintainers stay open without review. Issues are
welcome now; see [Issues](#issues).

## Issues

An issue is written so that someone can build from it without asking. Pick the form that fits:

| Form              | For                                                                                    | Label             |
| ----------------- | -------------------------------------------------------------------------------------- | ----------------- |
| Component request | a component, part or capability Aurora does not have                                   | `kind:request`    |
| Change            | an existing component, token, page or tool should do more, or do something differently | `kind:change`     |
| Defect            | something does not work as its page or the API charter says                            | `kind:defect`     |
| Design refinement | a component works but looks or feels off                                               | `kind:refinement` |
| Skill feedback    | one of the agent skills misled an agent or lacked something                            | `kind:skill`      |

Every form starts with **Use case** and **What was tried**; the rest depends on the kind. Open questions
of taste go under **Decisions for the maintainer**, each with its options and the one you recommend:
they become live variants to choose from. A **Demo** is a self-contained sketch in HTML and CSS with
made-up data (no script, no images, no external links), so the idea can be seen without a screenshot.

A new issue carries `state:needs-triage`. Triage asks for what is missing (`state:needs-info`), sizes it
(`size:s`, `size:m`, `size:l`) and marks it `state:ready` when it has the sections
`.github/issue-standard.json` lists for its kind and the judgement lines there hold. The maintainer
picks what to start (`state:started`). The labels of the standard live in `.github/labels.json`;
`node scripts/issue-labels.mjs --apply` writes them to GitHub.

## Dev loop

Node 24 and pnpm (the version in `package.json` `packageManager`; `corepack enable` picks it up).

```sh
pnpm install
pnpm lint            # eslint . and prettier --check .
pnpm check           # type check of the scripts and every package
pnpm test:fast       # unit tests: no network, no database, no browser
pnpm verify          # all of these and the repository's own checks, one line each
pnpm aurora:pack     # build, pack, publint and attw for every package
```

To install the packed packages in a throwaway project the way an app does, keep the tarballs:
`pnpm aurora:pack --out .pack && node scripts/consumer-smoke.mjs .pack` (`*.tgz` is ignored by git).

Run what your change touches while you work; run `pnpm verify` before every push. Prettier never
formats `.svelte` files: keep their indentation (tabs) as it is.

## Pull requests

- One intent per pull request. Fill in the template: **Changelog** (quoted in the release notes),
  **Visible in apps** and **Not checked by CI**. Visible in apps is one word: `fix` (something was
  wrong), `improvement` (it looks or behaves differently on purpose, also where an app can keep
  what it had) or `none` (nobody who uses an app sees or feels a difference). CI refuses a text the
  release notes could not quote (`scripts/ci/release-lines.mjs`); correct it and re-run the failed
  jobs.
- **Exactly one release label**, checked by CI:

  | Label          | When                                         | Version while 0.x | After 1.0 |
  | -------------- | -------------------------------------------- | ----------------- | --------- |
  | `aurora:patch` | a fix or small improvement to a package      | 0.3.4 → 0.3.5     | patch     |
  | `aurora:minor` | a new feature, or **any breaking change**    | 0.3.4 → 0.4.0     | minor     |
  | `aurora:major` | refused until the maintainer declares 1.0    | –                 | major     |
  | `aurora:skip`  | nothing under `packages/` changed (docs, CI) | no release        | –         |

  A change under `packages/` is always released, so `aurora:skip` is refused there.

- **Merging**: a pull request merges when an independent reviewer has reviewed it fully with no
  blocker and no major open, and the required check `ci-ok` is green on its final commit (a draft gets
  `ci-draft` instead, from a shorter run without the browser suites). Merges collect, and one release a
  day carries them: the highest label among them sets its version, once the nightly run over
  `main` is green (see `.github/workflows/release.yml`). Nothing is committed back to `main`.
- A component change updates its Handbook page and its Atlas specimen in the same pull request.
- No pull request writes a version. A change an app must act on adds an upgrade note,
  `packages/svelte/upgrade-notes/<slug>.md`; the release it lands in is read from the tags.
  A change that can alter a look ends its note with an `aurora-entry` block
  (`node scripts/ci/look-check.mjs` says for which components).
  An entry that grows by more than a tenth (the frame every page loads: 2 %) needs its reason in the pull request's text, one line
  that starts with `Size:` and names the changed file that grew; CI's job `size` measures against
  `main` and prints the line to fill in. The docs site's growing budgets have room over a baseline (`apps/docs/site-budgets.json`):
  a pull request within the room changes nothing, and the one that uses it up records CI's
  measure there with its reason.

## Language and public safety

- Code, comments, docs, commit messages and pull request text are in English, and so is every name:
  a value, a token, a story, the keys of sample data (R-NAMES-2 in the charter). Default copy inside
  components is English and comes from message packs.
- This repository is public, and its history is forever. Never commit or write in a pull request:
  secrets or tokens, names of private apps, organisations or people, private issue or pull request
  numbers, local file paths, or links to private repositories. Sample data is made up, and obviously
  so.
- Owner names and package scopes are derived (from `package.json`, `git remote`, or
  `github.repository_owner`), never hard-coded, so an account or scope rename stays a one-command
  change (`pnpm scope:set`, checked by `pnpm scope:check`).

## Reporting security issues

Never in a public issue. See [SECURITY.md](SECURITY.md).

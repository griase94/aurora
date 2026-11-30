# AGENTS.md: Aurora

Aurora is a Svelte 5 design system (tokens, components, Atlas showcase, Handbook) in a pnpm
workspace. This file is for coding agents; humans read README.md and CONTRIBUTING.md.

## Commands

```sh
pnpm install --frozen-lockfile
pnpm lint                 # eslint . && prettier --check .  (before every push)
pnpm check                # tsc for scripts, `check` in every package
pnpm test:fast [files]    # vitest unit lane; pass files while iterating
pnpm aurora:pack          # build + pack + publint + attw per package; tarballs removed
pnpm aurora:pack --out .pack && node scripts/consumer-smoke.mjs .pack
                          # keep the tarballs and install them in a throwaway project
pnpm scope:check          # every @<scope>/aurora-<name> agrees with package.json
pnpm scope:set <scope>    # move all packages to another npm scope
node scripts/release.mjs  # release logic (CI runs it on main; you never release by hand)
```

`pnpm pack` is pnpm's built-in command and packs the private root: use `pnpm aurora:pack`. `*.tgz` is
git-ignored.

## Layout

- `packages/<name>/`: released packages, all `@<scope>/aurora-<name>`, one lockstep version. In the
  repo `exports` point at `src/`; `publishConfig.exports` (applied by `pnpm pack`) at `dist/`.
- `apps/*` (Atlas and the Handbook) and `examples/*` (consumer apps that install the packed
  tarballs) arrive with the kit import; the workspace already lists them.
- `scripts/`: repo tooling with tests beside each script; `scripts/consumer/aurora-pin.mjs` is copied
  into apps and must stay dependency-free.
- `docs/CONSUMING.md`: the consumer contract. Change it with any change to how apps install Aurora.

## Skills

Task procedures live in `.claude/skills/` (index: `.claude/skills/README.md`). Read the one
that matches your task before you start:

- adding or changing a component, its props or exports, `kit:api` output:
  `building-components`
- Handbook stories, MDX pages, doc blocks: `writing-handbook-pages`
- `llms.txt`, `kit.json`, per-component Markdown, example files: `writing-agent-ready-docs`
- Atlas specimens, stage, frames, wall: `building-atlas-specimens`
- the docs site's build, caching, budgets, Storybook upgrades: `shipping-the-docs-site`

These skills describe `apps/docs` and `packages/svelte`. Until the kit import brings those
into this repository, their paths and commands do not resolve here; the skills guard starts
checking them once `apps/docs` exists.
A pull request that changes a convention updates its skill in the same pull request.

## Rules

- **Pull requests only**; never push to `main`. Draft until ready. Exactly one label of
  `aurora:{major,minor,patch,skip}`: `skip` only without `packages/**` changes, no `major` while 0.x
  (`minor` is breaking then). Fill the template's Changelog, Visible in apps and Not checked by CI.
- **Merge gate:** an independent review of the whole pull request with no blocker and no major
  open, plus a green `ci-ok` on the final head commit. Never an admin override. The merge releases by
  itself; never tag or create releases by hand, never commit a version bump.
- **Public repo, forever:** no secrets, no names of private apps, organisations or people, no
  private issue or PR numbers, no local absolute paths, no links to private repositories, in code,
  commits or PR text. Fabricated sample data only. English only.
- **Derived, not hard-coded:** owner from `git remote` or `github.repository_owner`, scope from
  `package.json`.
- **Workflows:** pull request checks on `pull_request` only, read-only token, actions pinned by
  commit SHA, untrusted PR text only through `env:`. A job that needs to write (an issue, a commit)
  gets that one permission and installs no dependencies. After editing a workflow run actionlint as
  CI does: `go run github.com/rhysd/actionlint/cmd/actionlint@v1.7.12` (or an installed
  `actionlint`).
- **What CI runs:** `kit`, `atlas` and `site` run what the diff reaches
  (`scripts/ci/kit-select.mjs`): a package, the lockfile, the docs app or `ci.yml` runs all ten kit
  shards, a change to kit spec files only runs those files. The label `ci:full` forces the full kit,
  `atlas` and `site` on a pull request; adding it re-runs CI. `kit-nightly.yml` runs the whole kit on
  `main` every night; `baselines.yml`, started by hand on a branch, rewrites the kit's visual
  baselines.
- **Never run prettier on `.svelte`**; keep each file's indentation.
- **A guard per fix:** a test that fails before the fix and passes after, where practical.

## Machine limits and cleanup

- Run only the tests your change touches; the PR's CI runs the rest. Vitest uses at most two
  workers; Playwright at most two workers.
- No mutation testing or fuzzing in parallel with other work.
- Reuse a running dev server for the same checkout; stop the ones you start by port:
  `lsof -ti tcp:<port> -sTCP:LISTEN | xargs kill`. Never `pkill node`.
- Remove what you created before you finish: temporary directories, containers (`docker run --rm`),
  worktrees of merged branches. Never stash, reset or clean a worktree another agent may share;
  commit work in progress instead.

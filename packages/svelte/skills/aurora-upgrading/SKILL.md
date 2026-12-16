---
name: aurora-upgrading
description: >-
  Moves an app from one Aurora version to another: reading the release notes of every version in between, pinning with aurora-pin, running the named codemods, re-installing Aurora's agent skills, triaging the behaviour changes no type check catches (toast lifetimes, drag-to-dismiss, empty-state announcements, URL words), fixing app tests that pinned library internals, running the local gates before a paid CI run, and the workaround-with-a-note pattern while a library fix is pending. Use when bumping or pinning @aurora/svelte or @aurora/tokens, when an Aurora release or codemod is mentioned, or when a type error, test failure or visual change appears right after an Aurora bump.
---

# Upgrading Aurora in an app

An Aurora bump is a migration, not a lockfile change. While Aurora is 0.x, every **minor**
may break the app; patches do not. A bump is done when the app type-checks, its tests pass,
every codemod a release names has run, every behaviour change in the range was looked at on
the screens it touches, and the pull request says all of it.

## Steps

1. **Find the range.** The current version is in the app's `package.json` (the
   `@aurora/svelte` tarball URL or npm spec); `.claude/skills/.aurora-skills.json` names the
   version the installed skills came from. The target is the newest release unless the task
   names one: `gh release list --repo <owner>/aurora --exclude-drafts --limit 5`. `<owner>`
   is the account in the pinned tarball URL.
2. **Read every release in the range, not only the target.** Each release's notes quote the
   pull requests' Changelogs; the breaking ones carry the migration note.
   ```sh
   pnpm exec aurora-skills notes <from> <to> > aurora-notes.md
   ```
   It prints every release after `<from>` up to `<to>`, oldest first, and ends with the
   lines to act on: `Codemods:` that are not `none`, `Visible in apps: fix | improvement`,
   breaking notes, and `not stated` (the notes did not say: read that pull request's
   Changelog yourself). Read every entry, not only that list.
3. **Read the target's known changes before you pin.** The installed skills describe your
   current version; the target's list of traps is in the repository at its tag:
   `gh api "repos/<owner>/aurora/contents/packages/svelte/skills/aurora-upgrading/references/known-changes.md?ref=v<to>" -q .content | base64 -d`.
4. **Pin and re-install the skills.** `node scripts/aurora-pin.mjs <to>` checks the
   checksums, rewrites the pins and installs (no `scripts/aurora-pin.mjs` in the app yet:
   copy it from the release notes' Install section first). Then `pnpm exec aurora-skills`
   copies the new version's skills into `.claude/skills/` (a target older than the skills
   has no such command: keep the installed skills and say so). Commit `package.json`, the
   lockfile and `.claude/skills/` together.
5. **Run the codemods** each release in the range names, oldest first:
   ```sh
   pnpm exec aurora-codemods --list
   pnpm exec aurora-codemods --rule <id> src            # dry run: read what would change
   pnpm exec aurora-codemods --rule <id> --write src
   pnpm exec aurora-codemods --rule <id> --check src     # CI form: exit 0 now
   ```
   Every `manual` note (`path:line: note`) is a place only you can finish: work through each
   and say in the pull request what you did. Read the diff of the rewrite, do not trust it.
6. **Triage the behaviour changes.** Go through [known-changes.md](references/known-changes.md)
   for every version in the range, and through your list from step 2. For each change, find
   the app's call sites (`grep`), decide per site, and fix. Type checks find renamed props;
   they do not find a toast that now stays forever or a dialog that now closes on a drag.
7. **Fix tests that pinned the library's internals.** A test that matches Aurora's generated
   CSS, a source string or a DOM detail the app does not own breaks on every bump without
   any user-visible change. Rewrite it to test the app's behaviour (what a person sees or
   can do), not Aurora's implementation. A test that caught a real behaviour change stays
   and the app adapts, or the change goes into step 8.
8. **A library defect: workaround with a note.** When the new version is wrong for the app
   and the fix belongs in Aurora: put the smallest workaround in ONE named place (a constant,
   helper or wrapper) with the comment
   `aurora-workaround: <what>; <Aurora issue or pull request>; remove when <version>`, and
   open that issue in generic words (the public repository never names the app or its
   data). On every later bump, run `grep -rn "aurora-workaround" src` first and remove the
   ones the new version fixes.
9. **Run every local gate before the first CI run** (CI may be paid; one red run costs more
   than the local gates): the type check (`svelte-check`, `tsc`), lint, unit tests, the
   build, the e2e specs of the screens the changes touch, the app's own extra lanes
   (database, secret scan). Then look at the touched screens at the widths `aurora-building-screens` names.
10. **Write the pull request:** from and to versions; per release, what applied and what you
    did; the codemods run and their manual notes handled; behaviour changes triaged with the
    decision per kind of site; workarounds added (with their removal condition) and removed;
    what you could not check.

## Check your work

```sh
node scripts/aurora-pin.mjs --verify                 # the pinned tarballs match their checksums
pnpm exec aurora-skills --check                      # the installed skills are this version's
pnpm exec aurora-codemods --check src                # no rule would still change a file
pnpm exec aurora-skills check-screen src
```

Green is every command exiting 0, plus the app's own type check, lint, unit and build.

## Sources

- `node_modules/@aurora/svelte/AGENTS.md` (imports, styles) and the repository's
  `docs/CONSUMING.md` (pinning, codemods, how a bump reaches an app).
- Semantic Versioning, major version zero: https://semver.org/#spec-item-4

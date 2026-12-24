---
name: release
description: >-
  Releases Aurora: the aurora:major, minor, patch and skip labels and the 0.x policy, what a merge to main releases, merging one pull request or a tested batch, where release notes come from, the release assets and the optional npm publish, rolling back a bad release, deprecations and cleanup releases. Use when labelling or merging a pull request, when a release run is pending, failed or missing, when asked to "release", "cut a version", "roll back" or "unpublish", or when a pull request deprecates or removes a public name.
---

# Releasing Aurora

A merge to `main` releases by itself: `.github/workflows/release.yml` runs on every push, and
`scripts/release.mjs` decides what it does. A human never tags, bumps a version or creates a
release. The version, `private: false` and the repository field are set in the CI runner only
and never committed back. Merge rules are in [AGENTS.md](../../../AGENTS.md) and
[CONTRIBUTING.md](../../../CONTRIBUTING.md).

## Rules

- **Exactly one label per pull request: `aurora:major`, `aurora:minor`, `aurora:patch` or
  `aurora:skip`.** CI checks it (`scripts/ci/label-rule.mjs`).
- **0.x policy.** `minor` is the breaking level (0.3.4 to 0.4.0), `patch` a fix or small
  improvement (0.3.4 to 0.3.5). `major` is refused until the maintainer declares 1.0. A new
  feature is `minor`.
- **`aurora:skip` only when nothing under `packages/` changed.** A change under `packages/`
  always releases, so `skip` is refused there. Docs, Atlas, Handbook and CI changes are `skip`.
- **What a merge releases.** The workflow takes the latest `vX.Y.Z` tag, collects the pull
  requests merged since, takes the highest label among them (`major`, then `minor`, then
  `patch`) and releases that version of every package (one lockstep version). Nothing under
  `packages/` changed since the tag: no release. Packages changed but no merged pull request
  carries a release label: the run fails loudly. Fix the label, then re-run the workflow, or
  run it by hand from `main` with a `level`.
- **Never tag, bump `package.json` versions or create a release by hand.** The release job
  creates the tag with the release.
- **Merges close together share one release.** A push's release run waits two minutes and then
  releases `main`'s tip as it is by then: every pull request merged since the latest tag, at the
  highest label among them, with every Changelog in the notes. The runs of the other merges find
  that commit tagged, release nothing and end green, or end cancelled when a newer run replaced
  them while they waited: neither says that a release was lost, or that one was made. Check the
  release instead: `gh release view` shows a new tag whose notes list your pull request. The
  run's notice says when it released a later commit than its own. Attestations name the run's own commit, which is then an ancestor of the
  tag; the documented `gh attestation verify` command checks the workflow and the branch and
  passes.
- **Merge a batch only when the whole batch was tested as one tree:** the pull requests merged
  together on a branch from `main`, in a pull request that is not a draft, with a green `ci-ok`
  on that head, then squash-merged in the same order while `main` stands still. Each of them also
  passed the merge gate on its own head. Otherwise merge one pull request, wait for its release,
  then merge the next: that is also the way to give a pull request a version of its own.
- **Release notes are the pull requests' own text.** `scripts/release.mjs notes` quotes each
  merged pull request's `## Changelog` section and its `Visible in apps: fix | improvement |
none` line. CI refuses a text the notes could not quote (`scripts/ci/release-lines.mjs`): they
  would say `not stated`. A change of behaviour is a `fix` or an `improvement` too. Write the
  Changelog for an app owner: what changed and what to do when it breaks them. A breaking change carries its migration note there.
  Each note states whether an app must run a codemod: `Codemods: none`, or `Codemods: <rule ids>`
  with the command (`pnpm exec aurora-codemods --rule <id> --write <paths>`). The upgrade notes
  added since the last tag (`packages/svelte/upgrade-notes/<slug>.md`) follow under
  `## Upgrade notes`.

## Assets and npm

- Every release has every package's tarball and `SHA256SUMS`, built with a read-only
  token, checked against the sums, attested for provenance and attached to the GitHub release.
  Apps install from these assets ([docs/CONSUMING.md](../../../docs/CONSUMING.md)).
- npm is off unless the repository variable `NPM_PUBLISH` is `true`. Then the `npm` job
  publishes the release's tarballs, after checking them against `SHA256SUMS`. The same variable
  reaches the pack step as `AURORA_NPM_PUBLISH`, so the packed agent index names npm only while
  that job runs. A version published later
  with the `npm_tag` input keeps its release-asset text. Never turn the variable on, or add a
  secret, without the maintainer.

## When a release run is red

Read the failed step first (`gh run view <id> --log-failed`). Nothing below touches a tag, and
nothing is lost by waiting: the next run releases every merge since the latest tag.

- **`build` failed:** nothing was released. The cause is on `main`: merge a fix with its label.
- **`publish` failed at the release step** (creating it or uploading its files): look whether `gh release view <tag>` shows a draft.
  A draft is what an upload that broke off left behind: delete that draft, only that
  (`gh release delete <tag> --yes`), then `gh run rerun <id> --failed`. No draft: re-run the
  same way; a release that is already published and matches its sums ends green.
- **A job after `publish` failed** (npm, telling consumers): the release stands. Re-run that job.

## Rolling back a bad release

- **Fix forward: merge a fix with `aurora:patch`.** Its release supersedes the bad one.
  Apps move to the new version by pinning it.
- **Never delete or move a tag, and never delete a release's assets.** The next release run
  plans from the latest tag, and apps pin tarball URLs and recorded checksums. A deleted draft
  (a failed upload left one) is the only release you remove, as the workflow's error says.
- **Immutable releases.** Once the repository turns on GitHub's immutable releases, a published
  release's tag and assets cannot change at all: fixing forward is the only path. Until then
  the rule is the same; the switch only makes it enforced.
- A release that must not be installed: say so in the fix's Changelog. A version already on
  npm can be deprecated there by the maintainer, not removed.

## Deprecations

- A pull request that deprecates a public name adds the tag `@deprecated Use <replacement>.`
  (`C-DEPRECATED-1` and `R-SEMVER-1` in `packages/svelte/CHARTER.md`), with a short reason where
  it helps, and keeps the old name working as an alias. The tag names no version: the release
  notes record when a name was deprecated. The label is `aurora:minor`: the new name is a feature.
- A rename a script can do ships its codemod now (`packages/svelte/codemods/rules/`), and the
  Changelog names it under `Codemods:` with the command. Apps move while both names work, and the
  cleanup release has to wait for the last of them. The Changelog says old name, new name and that the
  old one still works. `Visible in apps:` speaks of what a person sees on the screen: a rename is `none`.
- A deprecated alias stays until every consuming app's pinned Aurora version has the new name.
  It never goes in the pull request that deprecates it, nor one by one.

## Cleanup releases

Aliases are removed in batches, in a cleanup release: one pull request that removes only
deprecated names. Named values of a look that nobody decided to keep and no app uses are
marked deprecated and go the same way (R-LIFETIME-1 in `packages/svelte/CHARTER.md`), after the maintainer has seen the list.

- **Who decides:** the maintainer, who opens or approves it.
- **When:** each consuming app's pinned Aurora version, as the app's own pin file shows it, is a
  release that already has the new name of every alias in the batch. An app still pinned below
  that keeps the alias in place.
- **What it carries:** the removed names and their replacements, with a codemod where one is
  mechanical (`packages/svelte/codemods/`) and a migration note in the Changelog otherwise.
  Deprecated token aliases are removed together, never one by one (ADR L005, quoted in the
  charter's token rules).
- **Label:** the removal is breaking, so `aurora:minor` per the CONTRIBUTING table, every removed
  name listed in its Changelog as a migration note.

## Check your work

```sh
pnpm test:fast scripts/release.test.ts          # the release logic: labels, versions, notes
node scripts/release.mjs plan --head <sha> --prs prs.json --dry-run   # what a merge would release
gh run list --workflow release.yml --limit 3    # the runs of the latest merges
gh release view <tag>                           # the notes list your pull request, the assets are attached
```

Green is the test passing, no failed release run, and, when the merge changed `packages/`,
`gh release view` listing your pull request in the notes and every tarball and `SHA256SUMS` in the
assets.

## Sources

- `.github/workflows/release.yml`, `.github/workflows/release-build.yml` and
  `scripts/release.mjs`: what runs, in what order, with which permissions.
- `CONTRIBUTING.md` "Pull requests": the label table and the merge gate.
- `docs/CONSUMING.md`: how apps install from release assets, and why releases are immutable.
- Semantic Versioning, major version zero: https://semver.org/#spec-item-4
- GitHub immutable releases:
  https://docs.github.com/en/code-security/supply-chain-security/understanding-your-software-supply-chain/immutable-releases

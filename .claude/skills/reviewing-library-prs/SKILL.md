---
name: reviewing-library-prs
description: >-
  Reviews an Aurora pull request before merge, against the charter and the repository's rules: charter ids for every component change, the five parts of any new rule, public-repository hygiene, the release label, Changelog lines that the release notes can parse, entry sizes with a reason for growth, deprecation form, the local gates that CI would otherwise find, and skills updated with the convention they state. Use when asked to review, approve or "check before merge" an Aurora pull request or branch, or before marking your own Aurora pull request ready.
---

# Reviewing a library pull request

Review the whole diff against the pull request's base (`origin/main`, or the branch it is
stacked on), not the last commit. Report every finding with `path:line`, a severity (blocker,
major, minor) and a concrete failure: what breaks, for whom.
One review per pull request; a fix round re-checks only what changed.

## Read first

- The pull request body (Why, What, Changelog, Tests, Not checked by CI) and its label.
- `git diff <base>...HEAD --stat`, then the diff file by file.
- For components: open the charter sections of the rules the change touches
  (`packages/svelte/CHARTER.md`); cite rule ids, never paraphrases.

## The code, before the list

The list below catches forms. A review that found only forms has not read the change, so first
follow the code and try to break it:

- **Does it do what the body says?** Take each claim of What and Changelog and find the lines
  that make it true. A claim without lines is a finding, and so is a change the body leaves out.
- **What does a caller get who changes nothing?** Defaults, order of props, emitted events,
  the DOM a test or a selector hangs on. Where a likely query (text, role, name, a
  `data-*` attribute) finds something else now, the upgrade note names it; "nothing to do in an app"
  is a claim to check like any other.
- **The inputs nobody typed in:** empty, null, one, very many, very long, a second open instance,
  disabled, read-only, right to left, no JavaScript yet, a slow or failed answer.
- **What stays behind:** a listener, timer, observer or focus after close, unmount or a fast
  second click.
- **Do the tests fail without the change?** One that would pass on the base proves nothing.

## The list

Blockers:

1. **Public hygiene.** No added line, commit message or sentence of the body names an app, a
   customer, a person, a private repository or path, a dated decision or a quote (inside
   `<KitMaintainer>` and `parameters.kit.history` a date is fine beside the rule and its reason, a person
   or a decision's code is not); no secrets; English only. Everything pushed is published at once and history cannot be
   taken back. A removed line that held such a name is the repair, not the finding, and
   invented people in sample data are fine.
2. **Label.** Exactly one of `aurora:{major,minor,patch,skip}`; `skip` only without changes
   under `packages/`; `minor` for a feature or any break while 0.x (the `release` skill).
   The highest label of the day sets the version, so a wrong one ships a wrong version.
3. **A break without a migration note.** A removed or renamed prop, entry, export, token,
   default or behaviour is in `## Changelog` with what an app does, and a codemod when the
   change is mechanical. The release notes are the only place an app learns what to do.
4. **Charter.** `pnpm -C apps/docs kit:api` exits 0; `apps/docs/kit-api.exceptions.json`
   did not grow (it only shrinks); a waiver has a reason and is recorded. A raised count
   lets every later component break the rule unnoticed.

Majors:

5. **Changelog lines parse.** `Visible in apps: fix | improvement | none` and
   `Codemods: none | <ids with the command>` are plain lines under `## Changelog` as in
   the template, not headings of their own (`static` checks that they parse). Check that the word is
   true: a change of behaviour is never `none`.
6. **A new rule has its five parts** (the `changing-a-rule` skill), and the charter change is
   its own pull request.
7. **Skills follow conventions.** A changed convention updates the skill that states it, in
   `.claude/skills/` for Aurora work and in `packages/svelte/skills/` for apps (a screen rule;
   an upgrade trap as `packages/svelte/upgrade-notes/<slug>.md`, never a version heading; its
   `Find:` also reaches wrappers, own markup and tests where they apply, as that folder's README lists).
   `node scripts/ci/look-check.mjs` passes, and each entry is true: `was` is what the last
   release shows, the `keep` recipe brings it back on the page (size, place and colour; a `css` recipe sits in `@layer aurora.components`: utilities, later layers and unlayered styles always win over it, a rule in the same layer only when it is more specific), a `same` look has no visible difference, and
   `none` stands only for a defect, a removed part or accessibility.
   **A wrong note holds the merge:** one that says something untrue about what an app gets or has
   to do, or leaves out work. It is no follow-up, because a release can go out before the
   correction, and apps read the note that shipped.
8. **Sizes.** The summary of CI's job `size` says what each entry weighs against main. A
   `Size:` line in the text has to name the real cause: read what the growth is made of, and
   ask whether an accident is in it (a part needed only on opening that now loads at once). Growth a
   good change needs is no finding, and "make it smaller" is no fix to ask for. A new entry has no
   limit there, so its size is yours to judge. A docs site budget (Atlas, Handbook) needs nothing while it is
   within its room; the pull request that uses the room up edits `apps/docs/site-budgets.json`
   to CI's measure and says what grew and why.
9. **Deprecations** read `@deprecated Use <replacement>.` with no version in them
   (C-DEPRECATED-1), keep the old name working, and say so in the Changelog. A pull request
   that removes a deprecated name is a cleanup release (R-SEMVER-1), never a side effect.
   **A changed look** has its way back in the upgrade note (R-KEEP-1). Where the note says
   `none`, read the reason against its case: "it looks better" is no defect.
10. **Behaviour with a range** (a lifetime, delay, density, threshold) offers named values
    plus a custom one, settable per app and per use.
11. **Pinned regions** added or changed are opaque, flush and never move at the scroll end
    (the rule in `packages/svelte/skills/aurora-building-screens/references/pinned-regions.md`).
    **A page-level part** (an app frame, a page shell or header, a screen template, a list or
    detail page, a table, a form, the place a dialog or sheet stands) has renderings at 390, 744, 1024, 1440 and 3440 px,
    and they show what the extra room does. Another part needs all five only where width
    changes it. A break at 744 or 1024 that `main` has too is a finding for an issue, no blocker here.
    **A default works untouched.** "The app can set it" does not answer a default that looks
    wrong at one of these widths: that is a finding. The maintainer picks the new
    default, and the old value stays a named one.
12. **The critique ran.** When the diff changes what a story or a page renders, the body says that
    a fresh agent or a person who did not build it looked at the final pictures (the role, never
    a name), what was found and what became of it
    (`.claude/skills/taking-an-issue-to-release/references/design-critique.md`).
    Missing: a finding, also when the pull request is one small fix. So are pictures of only the page
    a fault was found on, when other families show the changed code. Your own reading of the diff does not stand in for it; if you built
    nothing here and have the pictures, run it by that page. A documented look is no finding.
13. **Direction.** Logical properties only; no `:dir(` (the guard
    `tests/unit/kit-no-dir-pseudo.test.ts`).
14. **Someone can choose it.** A new or changed component has its "When to use" blocks
    (`writing-handbook-pages`), in words a stranger to the library understands.
15. **Skill notes.** A `Skill notes:` line in the body becomes an issue: draft it with the
    "Skill feedback" form's sections and the labels `kind:skill` and `area:skills`, and put the draft in your
    review for the maintainer to file. The line is evidence that a skill misled someone;
    dropped, the next agent is misled the same way.
16. **Names are English** (R-NAMES-2). Read every added name: value, variant, token, attribute, slot,
    id, story, file, sample data. `tests/unit/names-in-english.test.ts` knows a few German words and
    proves nothing about the rest. In what ships it is a major (apps copy it, and a rename takes a
    codemod), in a test or a story a minor.

Minors: names (R-NAMES-1), docs wording, test names, comments that restate code.

## The gates CI would otherwise find

Before approving, the author ran (or you run):

```sh
pnpm verify --browser   # unit lane with its guards, charter, pages, types, lint, look rule, and the
                        # changed pages in a browser; without `--browser` when no page changed
```

A pull request that adds or renames an entry also runs `pnpm aurora:pack` and the Atlas specs of
the pages it touches. Guards on `main` apply to files the
pull request adds even where nothing overlaps: merge `main` in before the last run.

## Verdict

One line first: merge, merge after fixes, or do not merge. Then the findings, most severe
first. Say what you did not check (a rendering, a screen reader, a real phone).

## Sources

- AGENTS.md "Rules" and "Append files"; CONTRIBUTING.md "Pull requests".
- `.github/pull_request_template.md`; `scripts/release.mjs` (its `notes` command) reads its lines.

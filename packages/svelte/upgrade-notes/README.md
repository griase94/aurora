# Upgrade notes

One file per change an app must act on: what changes on screen or in behaviour that a type
check does not catch, how to find the app's sites, and what to decide. A pull request adds
`<slug>.md` here (slug: `a-z`, `0-9` and `-`) and never edits another pull request's file, so
parallel pull requests do not conflict.

```md
# DateField shows the locale's order

- What changed, in one or two sentences, for an app.
- Find: `grep -rn "<DateField" src`.
- Decide/Do: what to change per site, and when to leave it.
- Check: what to look at once it is done.
```

- The first line is `# <what changes for an app>`, then a blank line, then the body. No other
  line starts with `#` outside a code fence.
- No version anywhere: neither the title nor the body names one. The version of a note is the
  lowest release tag that contains the commit that added its file; a note in no release yet
  is listed as `Unreleased`.
- `scripts/pack.mjs` writes every note into the marker region of
  `skills/aurora-upgrading/references/known-changes.md` when it packs the package, as
  `## <version>` with one `### <title>` per note, and restores the tracked file afterwards.
  The release notes list the notes added since the last release under `## Upgrade notes`.
- This directory is not shipped as is: it is outside `skills/` and not in the package's
  `files`. `scripts/upgrade-notes.mjs` holds the format; `tests/unit/upgrade-notes.test.ts`
  checks every note here.

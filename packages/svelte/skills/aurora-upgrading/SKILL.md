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
   is the account in the pinned tarball URL (an app pinned from npm has none: take the owner
   from the package's `repository` field and pass `--repo <owner>/aurora` to `notes`).
2. **Read every release in the range, not only the target.** Can this machine not reach GitHub?
   Then stop and say so if the new version is not installed yet. If it is, skip this step and step
   3: `aurora-upgrade plan` (step 6) names the changes; where that does not run, read all of the
   installed `references/known-changes.md`. Say so in the pull request. With GitHub:
   ```sh
   pnpm exec aurora-skills notes <from> <to> > aurora-notes.md
   ```
   It prints the Changelogs of every release after `<from>` up to `<to>`, and ends with what to act
   on: one line per pull request that shows in an app, brings a codemod, breaks something or
   left one of these open (`not stated`: read that pull request's Changelog yourself), and one
   per upgrade note. Read every entry, not only that list. The command comes with the
   installed package from 0.24.0 on; an app on an older version reads each release with
   `gh release view v<x> --repo <owner>/aurora` instead, or runs `notes` after step 4.
3. **Read the known changes before you pin.** The installed skills describe your current
   version; the list of traps for every version ships in the newest release's tarball
   (`<latest>` from step 1), so read it from there even when your target is older:
   `gh release download v<latest> --repo <owner>/aurora --pattern '*-aurora-svelte-<latest>.tgz' -O - | tar -xzOf - package/skills/aurora-upgrading/references/known-changes.md`.
4. **Pin and re-install the skills.** First keep the old side for step 11: pictures of every screen
   now, or a second checkout of the commit you start from (the checkout when you come from below
   0.60: the scan can shoot it only after the pin). Pinned already? The old side is a checkout of the
   parent of the commit that pinned it (`git log -- package.json`). `node scripts/aurora-pin.mjs <to>`
   checks the checksums, rewrites the pins and installs (no `scripts/aurora-pin.mjs` in the app yet:
   copy it from the release notes' Install section first). Then `pnpm exec aurora-skills` copies the
   new version's skills into `.claude/skills/` (a target older than the skills has no such command: keep
   the installed ones and say so). Commit `package.json`, the lockfile and what the command wrote together.
   **It replaced the text you are reading:** read `.claude/skills/aurora-upgrading/SKILL.md` from the disk
   now, and go on with the step after its pin.
5. **Run the codemods** each release in the range names, oldest first:
   ```sh
   pnpm exec aurora-codemods --list
   pnpm exec aurora-codemods --rule <id> src            # dry run: names the files and the manual notes
   pnpm exec aurora-codemods --rule <id> --write src    # on a clean tree; then git diff
   pnpm exec aurora-codemods --rule <id> --check src     # CI form: exit 0 now
   ```
   Every `manual` note (`path:line: note`) is a place only you can finish: work through each
   and say in the pull request what you did, also for a site that is right as it stands (its note
   stays and never fails `--check`). Read the diff of the rewrite, do not trust it.
   Then dry-run every rule that `--list` prints and the notes of the range did not name: a
   release whose notes say `Codemods: not stated` can still ship its rule.
6. **Keep the look.** An upgrade changes nothing people see unless the person wants it:
   ```sh
   pnpm exec aurora-upgrade plan --from <from>    # what changes, what can stay, what cannot
   pnpm exec aurora-upgrade apply --from <from>   # keeps every old look it has a recipe for
   pnpm exec aurora-upgrade check                 # exit 0 once nothing is left for you; it reads files, not the page
   ```
   Do what `apply` lists under "Left for you", then `done <id>`; until then `apply` exits 1,
   which is no failure. Take no new look in the upgrade's own commit: `offers` lists them for
   later, one by one. How each command works and what to commit:
   [keep-the-look.md](references/keep-the-look.md). It also says how to see on the page that a kept look holds. None of this covers behaviour: that is step 7.
7. **Triage the behaviour changes**, the notes `plan` lists under "What else changed". Run the
   command it gives: it writes the notes on your app's parts and on the installed skills into a
   file. Read that file to its end, every note; one on the skills can ask something of the app
   too. Notes on parts the app does not show have a command of their own: read one when its
   name is something the app has built itself. For the versions up to 0.30.1 in your range
   read [known-changes.md](references/known-changes.md); later ones are in the file.
   - Take the notes one after the other, then your list from step 2. For each, find the app's
     call sites (copy file and line from `grep -rn`, never from memory), decide per site, and fix. The note's
     `Find:` is only the start: look also for wrappers that set a hook it names (`--au-…`) and for the app's own markup with the part's `data-slot`.
     A type check finds no toast that now stays forever and no dialog that now closes on a drag.
   - Look for what the app built itself that the range now ships: for each new entry in the
     notes (`@aurora/svelte/<entry>`), search the app for a stand-in or a component of that name
     (`check-screen src` lists native ones as `hand-made-control`). Swap it where the look stays the same; a swap
     people would see is a decision for whoever owns the app's look: name file and entry in the pull request.
   - Done when the pull request (or your answer) has a line for each note that touches the app ("`<file:line>`,
     did …"), one for the notes without a hit and what you searched for, one for those left
     unread as about other parts, and one for what the app built itself.
8. **Fix tests that pinned the library's internals.** A test that matches Aurora's generated CSS, a source
   string or a DOM detail the app does not own breaks on every bump: test what a person sees or can do. A toast
   over an open dialog is also spoken through a live region: look for its words inside `[data-slot="toaster"]`.
   A codemod can miss an old name or value in a test that reads your sources, and step 5 runs on `src` only: search the tests too. A test that needs a page to scroll brings its own room: rows can get shorter. A test that caught a real behaviour change stays: the app adapts or, if the library is wrong, step 9.
9. **A library defect: workaround with a note.** When the new version is wrong for the app
   and the fix belongs in Aurora, load the skill `aurora-reporting-gaps` (kind `defect`): it
   checks that this is the library's to fix, gives the workaround its one named place and
   its `aurora-workaround:` comment, drafts the issue in general words and says how it is
   filed: on the person's yes for that text, or as the filing setting they made allows.
10. **Close what the range closed.** List the open ends:
    `grep -rnE "aurora-(workaround|open):" src` (`aurora-open` is a setting nobody has chosen
    yet: ask the person, and set the answer as `aurora-theming` says, in a commit of its own) and `pnpm exec aurora-skills gap status`, which says
    for each filed gap what its issue asks of the app. "The gap's folder goes" means all of it,
    also `presentation/`, which git ignores and `git rm` leaves behind:
    - _closed as done_, or a workaround whose change the notes from step 2 name (a note
      carries the issue's number): move to that version, remove the workaround and the gap's
      folder. Done before this range: the triage comment on the issue names the release.
    - _closed as a duplicate_: the workaround comment takes the surviving issue's address
      (the comment is what the next bump finds); the gap's folder goes.
    - _declined_: the workaround is the app's own code now. Replace the `aurora-workaround`
      comment with a plain one that says why the code exists, and delete the gap's folder;
      the issue keeps the history.
    - _a question waits_: answer it as `aurora-reporting-gaps` step 9 says; the answer is
      posted on the person's yes for that text, or as that skill's filing setting says.

    Then show the person the lines in `.aurora/skill-notes.md` (skills that misled since
    the last bump): each one becomes a gap of kind `skill` or is deleted.

11. **Run every local gate before the first CI run** (CI may be paid; one red run costs more
    than the local gates). Take the list from the app's CI file, job by job, not from memory: type
    check, lint, unit tests, build, the e2e specs of the screens the changes touch, and its own
    lanes (database, secret scan, a brand check, a size limit). Then picture every screen, not only those you touched,
    before and after at the widths `aurora-building-screens` names. For each pair that differs, someone who
    did not do the upgrade (a fresh agent will do) says better, equal or worse, and why. "Worse" is fixed, set back
    with the library's own setting, or put to the owner of the look, never left for them to find.
    When nobody else could look, the pull request says so.
    Before the gates, merge the app's main if it moved and run step 6's `plan` again for its new files. Run step 1's
    `gh release list` again: as the task is worded, a newer release joins the range (steps 2 to 10 for it alone) or is named as not included.
12. **Write the pull request:** from and to versions; per release, what applied and what you
    did; what looks different although nobody asked for it (`plan` lists it, with the reason);
    the codemods run and their manual notes handled; behaviour changes triaged with the
    decision per kind of site; workarounds added (with their removal condition) and removed;
    what you could not check.

## Check your work

```sh
node scripts/aurora-pin.mjs --verify                 # the pinned tarballs match their checksums
pnpm exec aurora-skills --check                      # the installed skills are this version's
pnpm exec aurora-codemods --rule <id> --check src     # each rule from step 5: nothing left
pnpm exec aurora-upgrade check                       # every kept look in the files (the page: step 6), nothing open
pnpm exec aurora-context check                       # only with a design-context.json: DESIGN.md is current
pnpm exec aurora-skills check-screen <files>          # the files this upgrade changed
pnpm exec aurora-check-css                            # after the build: no rule restyles a whole page or list
```

Run `check-screen` on `src` once as well; in files the upgrade did not touch, list what it finds
in the pull request, unfixed. `aurora-check-css` lists every built rule, the app's and the packages', and prints
the mend under each kind. Search the names it gives in `src`: a rule found there takes the mend if the
look stays the same. One found only in `node_modules/@aurora/svelte` is a defect of Aurora (step 9), one from
another package is reported there. What has to stay goes behind `--allow '<start of its selector>'`,
each with its reason in the pull request. Green: every command in the block exits 0, and the app's type check, lint, unit and build pass.

## If this skill misled you

One line in `.aurora/skill-notes.md`: the skill, the Aurora version, what it said or left
out, what was right. Step 10 of the next bump shows it to the person.

## Sources

- `node_modules/@aurora/svelte/AGENTS.md` (imports, styles) and the repository's
  `docs/CONSUMING.md` (pinning, codemods, how a bump reaches an app).

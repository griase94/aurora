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
2. **Read every release in the range, not only the target.** Each release's notes quote the
   pull requests' Changelogs; the breaking ones carry the migration note.
   ```sh
   pnpm exec aurora-skills notes <from> <to> > aurora-notes.md
   ```
   It prints every release after `<from>` up to `<to>`, oldest first, and ends with the
   lines to act on: `Codemods:` that are not `none`, `Visible in apps: fix | improvement`,
   breaking notes, and `not stated` (the notes did not say: read that pull request's
   Changelog yourself). Read every entry, not only that list. The command comes with the
   installed package from 0.24.0 on; an app on an older version reads each release with
   `gh release view v<x> --repo <owner>/aurora` instead, or runs `notes` after step 4.
   `notes` reads GitHub. Without access to it do not try again: skip this step and step 3,
   pin unless the new version is installed already, and let `aurora-upgrade plan`
   (step 6) name the changes; say so in the pull request.
3. **Read the known changes before you pin.** The installed skills describe your current
   version; the list of traps for every version ships in the newest release's tarball
   (`<latest>` from step 1), so read it from there even when your target is older:
   `gh release download v<latest> --repo <owner>/aurora --pattern '*-aurora-svelte-<latest>.tgz' -O - | tar -xzOf - package/skills/aurora-upgrading/references/known-changes.md`.
4. **Pin and re-install the skills.** First keep the old side for step 11: pictures of the
   app's main screens now, or a second checkout of the commit you start from.
   `node scripts/aurora-pin.mjs <to>` checks the
   checksums, rewrites the pins and installs (no `scripts/aurora-pin.mjs` in the app yet:
   copy it from the release notes' Install section first). Then `pnpm exec aurora-skills`
   copies the new version's skills into `.claude/skills/` (a target older than the skills
   has no such command: keep the installed skills and say so). Commit `package.json`, the
   lockfile and `.claude/skills/` together.
5. **Run the codemods** each release in the range names, oldest first:
   ```sh
   pnpm exec aurora-codemods --list
   pnpm exec aurora-codemods --rule <id> src            # dry run: names the files and the manual notes
   pnpm exec aurora-codemods --rule <id> --write src    # then read the rewrite: git diff
   pnpm exec aurora-codemods --rule <id> --check src     # CI form: exit 0 now
   ```
   Every `manual` note (`path:line: note`) is a place only you can finish: work through each
   and say in the pull request what you did. Read the diff of the rewrite, do not trust it.
   Then dry-run every rule that `--list` prints and the notes of the range did not name: a
   release whose notes say `Codemods: not stated` can still ship its rule, and a rule with
   nothing to do in the app says so in a second.
6. **Keep the look.** An upgrade changes nothing people see unless the person wants it:
   ```sh
   pnpm exec aurora-upgrade plan --from <from>    # what changes, what can stay, what cannot
   pnpm exec aurora-upgrade apply --from <from>   # keeps every old look it has a recipe for
   pnpm exec aurora-upgrade check                 # exit 0 once nothing is left for you
   ```
   Do what `apply` lists under "Left for you", then `done <id>`; while something is on that
   list, `apply` exits 1, which is no failure. It asks nothing about parts the app does not show.
   A part the app starts to use later has its new look from the start.
   Do not take a new look in the upgrade's own commit: `offers` lists them for later, one
   by one. How each command works and what to commit: [keep-the-look.md](references/keep-the-look.md).
   This step says nothing about behaviour: the next one is as much part of the upgrade.
7. **Triage the behaviour changes**, the notes `plan` lists under "What else changed". The list
   gives the command that writes those of your app's parts and of the installed skills into a
   file: run it and read that file to its end, every note and not a choice of them. A note on
   the skills can ask something of the app too, such as an instruction to reword. The notes on
   parts the app does not show are named after it, with a command of their own; read one of
   them when its name is something the app has built itself. They are the sections of [known-changes.md](references/known-changes.md) after 0.30.1,
   so read that file only for the versions up to 0.30.1 in your range.
   - Take the notes one after the other, then your list from step 2. For each, find the app's
     call sites (`grep`), decide per site, and fix. Type checks find renamed props; they do not
     find a toast that now stays forever or a dialog that now closes on a drag.
   - Look for what the app built itself that the range now ships: for each new entry in the
     notes (`@aurora/svelte/<entry>`), search the app for its own version (a folder of
     stand-ins, a component of the same name, a wrapper over the native element). Swap it
     where the look stays the same; a swap people would see goes into the pull request as a
     decision for whoever owns the app's look, with the file and the entry named.
   - This step is done when the pull request has a line for each note that touches the app
     ("`<file:line>`, did …"), one line that names the notes without a hit and what you searched
     for, one that names those you left unread as about other parts, and one for what the app built itself.
8. **Fix tests that pinned the library's internals.** A test that matches Aurora's generated
   CSS, a source string or a DOM detail the app does not own breaks on every bump without
   any user-visible change. Rewrite it to test the app's behaviour (what a person sees or
   can do), not Aurora's implementation. A test that caught a real behaviour change stays
   and the app adapts, or the change goes into step 9.
9. **A library defect: workaround with a note.** When the new version is wrong for the app
   and the fix belongs in Aurora, load the skill `aurora-reporting-gaps` (kind `defect`): it
   checks that this is the library's to fix, gives the workaround its one named place and
   its `aurora-workaround:` comment, drafts the issue in general words and shows it to the
   person. It is filed on their yes for that text, never without it.
10. **Close what the range closed.** List the open ends:
    `grep -rn "aurora-workaround" src` and `pnpm exec aurora-skills gap status`, which says
    for each filed gap what its issue asks of the app:
    - _closed as done_, or a workaround whose change the notes from step 2 name (a note
      carries the issue's number): move to that version, remove the workaround and the gap's
      folder. Done before this range: the triage comment on the issue names the release.
    - _closed as a duplicate_: the workaround comment takes the surviving issue's address
      (the comment is what the next bump finds); the gap's folder goes.
    - _declined_: the workaround is the app's own code now. Replace the `aurora-workaround`
      comment with a plain one that says why the code exists, and delete the gap's folder;
      the issue keeps the history.
    - _a question waits_: answer it as `aurora-reporting-gaps` step 9 says; the answer is
      posted on the person's yes for that text.

    Then show the person the lines in `.aurora/skill-notes.md` (skills that misled since
    the last bump): each one becomes a gap of kind `skill` or is deleted.

11. **Run every local gate before the first CI run** (CI may be paid; one red run costs more
    than the local gates): the type check (`svelte-check`, `tsc`), lint, unit tests, the
    build, the e2e specs of the screens the changes touch, the app's own extra lanes
    (database, secret scan). Then picture the touched screens before and after at the widths
    `aurora-building-screens` names. For each pair that differs, someone who did not do the
    upgrade (a fresh agent will do) says better, equal or worse, and why. "Worse" is fixed, set
    back with the library's own setting, or put to the person who owns the look; it is never left
    for them to find. When nobody else could look, the pull request says so.
    A release can land while you work: run step 1's `gh release list` once more before the
    gates. A newer release either joins the range (steps 2 to 10 for it alone) or is named in
    the pull request as not included, by the task's wording.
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
pnpm exec aurora-upgrade check                       # every kept look in place, nothing open
pnpm exec aurora-context check                       # only with a design-context.json: DESIGN.md is current
pnpm exec aurora-skills check-screen <files>          # the files this upgrade changed
```

Run `check-screen` on `src` once as well: a finding in a file the upgrade did not touch is
older than the upgrade; list it in the pull request instead of fixing it here.

Green is every command exiting 0, plus the app's own type check, lint, unit and build.

## If this skill misled you

One line in `.aurora/skill-notes.md`: the skill, the Aurora version, what it said or left
out, what was right. Step 10 of the next bump shows it to the person.

## Sources

- `node_modules/@aurora/svelte/AGENTS.md` (imports, styles) and the repository's
  `docs/CONSUMING.md` (pinning, codemods, how a bump reaches an app).
- Semantic Versioning, major version zero: https://semver.org/#spec-item-4

# Consuming Aurora

How an app depends on Aurora, today (release assets) and later (npm), and how it moves from one
version to the next. `<owner>` below is the GitHub account that owns the Aurora repository.

## Versions

- One release a day carries every pull request merged since the last one, once the nightly tests
  over `main` are green, with no human step. The highest label among them picks the level:
  `aurora:patch`, `aurora:minor`, `aurora:major` (`aurora:skip` releases nothing). A red night
  releases nothing, and a fix that cannot wait gets a release of its own in between.
- All packages share one version (lockstep). Install packages of the same version together.
- While Aurora is `0.x`, a **minor** release may break your app; a patch release does not.
- `0.0.x` releases were pipeline proofs of a throwaway package that has since been removed. Do not
  depend on them; `0.1.0` is the first release with the kit.

## Today: release assets

Until the packages are on npm, an app needs **pnpm 10.x**: the contract relies on `pnpm.overrides`
in `package.json`, and `aurora-pin` runs `pnpm install`. pnpm 11 and newer do not work: they no
longer read `pnpm.overrides` from `package.json`, and they block tarball URLs as subdependencies by
default (`blockExoticSubdeps`), so a package's siblings would be fetched from the npm registry
instead of the release. `aurora-pin` refuses any other pnpm; pin it with
`"packageManager": "pnpm@10.x.y"`. The way forward is tracked in
[issue 95](../../../issues/95). npm (`overrides`), Yarn (`resolutions`)
and Bun are not supported yet.

Each [GitHub release](../../../releases) carries one tarball per package, `SHA256SUMS`, and release
notes with the snippet for that version. An app's `package.json`, as `aurora-pin` writes it:

```json
{
  "dependencies": {
    "@aurora/svelte": "https://github.com/<owner>/aurora/releases/download/v0.1.0/griase94-aurora-svelte-0.1.0.tgz"
  },
  "pnpm": {
    "overrides": {
      "@griase94/aurora-svelte": "https://github.com/<owner>/aurora/releases/download/v0.1.0/griase94-aurora-svelte-0.1.0.tgz",
      "@griase94/aurora-tokens": "https://github.com/<owner>/aurora/releases/download/v0.1.0/griase94-aurora-tokens-0.1.0.tgz"
    }
  },
  "aurora": {
    "sha256": {
      "griase94-aurora-svelte-0.1.0.tgz": "<sha256 from SHA256SUMS>",
      "griase94-aurora-tokens-0.1.0.tgz": "<sha256 from SHA256SUMS>"
    }
  }
}
```

- **The key is the import name.** Code imports `@aurora/svelte`; pnpm links the tarball under that
  key, so the npm scope never appears in app code and a scope change touches only `package.json`.
  List only the packages you import.
- **Every package of the release gets an override**, including the ones you do not list. A packed
  package depends on its siblings under their scoped names (pnpm rewrites `workspace:*` to
  `@griase94/aurora-tokens@0.1.0` on pack). Without an override for a sibling, pnpm asks the npm
  registry for that name: today the install fails, and once anyone can publish under the scope it
  would install their package (dependency confusion). With an override for each package, every
  Aurora name resolves to a tarball of the same release, one copy each. `aurora-pin` reads the
  release's package list from its `SHA256SUMS`, so you never maintain this list by hand. Keep the
  overrides until the packages are on npm under a reserved scope.
- **Integrity is checked by `aurora-pin`, not by pnpm.** pnpm records no `integrity` for a tarball
  URL outside a registry; `pnpm-lock.yaml` holds only `resolution: { tarball: <url> }`, and
  `pnpm install --frozen-lockfile` installs whatever bytes the URL serves. Two things protect an app:
  1. **Immutable releases.** Aurora's repository turns on GitHub's immutable releases, so a
     published release's assets and tag cannot be replaced. (Until that switch is on, treat the
     next point as the only guard.)
  2. **Checksums.** `aurora-pin` downloads `SHA256SUMS` and every tarball, refuses to pin when one
     does not match, and records each tarball's sha256 under `aurora.sha256`. Run
     `node scripts/aurora-pin.mjs --verify` in the app's CI: it downloads the pinned assets again and
     fails when one differs from the recorded checksum.
- **Provenance** (optional, in CI or by hand): each tarball carries a build provenance attestation.
  Check that the release workflow built it on `main`, not only that some workflow of the repository
  did:

  ```sh
  gh release download v0.1.0 --repo <owner>/aurora
  sha256sum -c SHA256SUMS
  gh attestation verify griase94-aurora-svelte-0.1.0.tgz --repo <owner>/aurora \
    --signer-workflow <owner>/aurora/.github/workflows/release.yml --source-ref refs/heads/main
  ```

- **Hosting.** Release assets of a public repository download without authentication, so a build on
  any CI or hosting provider needs no token.

## Pinning a version: `aurora-pin`

Copy [`scripts/consumer/aurora-pin.mjs`](../scripts/consumer/aurora-pin.mjs) into your app as
`scripts/aurora-pin.mjs` (it needs only Node 24) and run it from the app's root:

```sh
# first time: say where Aurora lives and which packages you import
node scripts/aurora-pin.mjs 0.1.0 --owner <owner> --add svelte

# every bump after that: the owner is read from the current pins
node scripts/aurora-pin.mjs 0.2.0

# in CI: the pinned assets still match the recorded checksums
node scripts/aurora-pin.mjs --verify
```

It rewrites every `@aurora/<name>` dependency, the overrides for every package of the release and the
recorded checksums, then runs `pnpm install` (`--no-install` skips that). The npm scope comes from the
release's tarball names; `--scope <scope>` only asserts it. Flags take `--x value` or `--x=value`;
an unknown flag is refused. Commit `package.json` and `pnpm-lock.yaml` together.

## Running codemods

A release whose notes say "Codemods: <rule ids>" needs one run in the app. The runner is the
package's `aurora-codemods` bin, so it works under the `@aurora/<name>` alias that `aurora-pin`
installs:

```sh
pnpm exec aurora-codemods --help                      # the options
pnpm exec aurora-codemods --list                      # the rules this version ships
pnpm exec aurora-codemods --rule <id> src             # dry run: what would change, nothing written
pnpm exec aurora-codemods --rule <id> --write src     # rewrite the files
pnpm exec aurora-codemods --rule <id> --check src      # CI: exit 1 while a file would change
```

The summary line reads `N file(s) to rewrite, M manual note(s), K scanned`. Manual notes are places a
rule reports but does not rewrite; they are listed apart as `path:line: note` and never fail `--check`.
A run without `--write` ends with "dry run: nothing was written".

Run `--check` on its own: with `--write` the files are already rewritten and it still exits 1.

Without the bin link, call the file directly: `node node_modules/@aurora/svelte/codemods/run.mjs --list`.
"Codemods: none" means nothing to run.

## Keeping the look

A release can change how a component looks. Each such change says in the package what it was, what
it is and how an app keeps the old look; the `aurora-upgrade` bin applies that, after the bump and
the codemods:

```sh
pnpm exec aurora-upgrade plan --from <version>    # what changes, what can stay, what cannot
pnpm exec aurora-upgrade apply --from <version>   # put the old looks in place
pnpm exec aurora-upgrade check                    # CI: exit 1 while a kept look is missing, work is left, or a part does not build
pnpm exec aurora-upgrade offers                   # the new looks the app holds back
pnpm exec aurora-upgrade take <id>                # use one of them
```

Commit what it writes: `aurora-keep.css` and its import, attributes on `<html>`, props, and the
record `.aurora/looks.json`. A look that was a defect, was removed or kept someone from using the
page does not come back; `plan` lists those first.

`pnpm exec aurora-upgrade-scan` shows the result: it photographs and measures the app's pages before
and after, and lists every difference with the note that announces it, or without one. It needs
Playwright in the app and a list of pages, `.aurora/surfaces.mjs`; `--help` explains both.

`pnpm exec aurora-check-css` reads the app's built CSS and lists the rules that make the browser
restyle a whole page or list when a few elements change, with what to write instead. One such rule
of the app hides what Aurora saves there. Exit 1 while there is one: it can stand in CI after the build. A rule that
has to stay, say from another package, is named with `--allow '<start of its selector>'`.

The package carries Aurora's own design document, `node_modules/@aurora/svelte/DESIGN.md`. An
app's `DESIGN.md` needs only what is the app's: its brand, the meaning of its own colours, the
settings it chose, its own components and pages. For the rest it points at that file, which
always describes the installed version. A section or generated block that goes for that reason
also goes from `design/design-context.json` (next paragraph).

An app that keeps a design document (`DESIGN.md`) with values from the library lets
`aurora-context` hold it true: `write` fills the blocks between `generated:start` and
`generated:end` from the installed version, `check` is for CI and also names the sections whose
sources changed since somebody read them (`read <heading>` says they still hold). What comes from
where stands in `design/design-context.json`; the comment at the head of
`node_modules/@aurora/svelte/upgrade/context.mjs` explains that file.

Some components bring their own stylesheet, which `src/app.css` does not import. To hear also of
values that hold only inside a dialog or a form, name both in all three commands:
`--css src/app.css --css 'node_modules/@aurora/svelte/dist/components/ui/*/*.css'`.

## Agent skills

Each version ships agent skills for the app's coding agents: how to build screens the
library's way (`aurora-building-screens`) and how to move to a new version
(`aurora-upgrading`). Install them into the app's `.claude/skills/` and commit the folder:

```sh
pnpm exec aurora-skills            # copy this version's skills in
pnpm exec aurora-skills --check    # CI: exit 1 when they are not this version's
pnpm exec aurora-skills --list     # the skills this version ships
```

Run it after every bump, right after `aurora-pin`: the skills describe the version you pinned.
It replaces the folders it installed before (recorded in `.claude/skills/.aurora-skills.json`)
and never touches a skill it did not install. It also writes `.claude/rules/aurora-screens.md`, which
leads an agent to the right skill as soon as it opens a `.svelte` file: commit it too. Keep the app's
formatters and linters off what it installs (for example `.claude/skills/aurora-*` and
`.claude/rules/aurora-*` in `.prettierignore`), or `--check`
reports their rewrites as differences.
Without the bin link: `node node_modules/@aurora/svelte/skills/install.mjs`.

## Screen templates

Screen templates are whole screens built from Aurora's parts, for cases apps keep meeting, such as
a public form. The package ships their source in `templates/`; the `aurora-templates` bin lists
them and copies one into the app:

```sh
pnpm exec aurora-templates list                 # what this version ships, with "use when"
pnpm exec aurora-templates list refund claim    # the templates matching the words, best first
pnpm exec aurora-templates show <id>            # files, data, states, decisions, known gaps
pnpm exec aurora-templates add <id> [--to <dir>]  # copy the files into the app
```

`add` never overwrites: when a destination file exists, it copies nothing. The copy belongs to the
app. A version bump does not update it, and the first line of each copied file
(`aurora-template: <id>@<version>`) says where it came from. Without `--to` the files go to a folder
of their own under the app's lib folder (`screens/<id>`); a project without a lib folder has to name
one. `--no-fixtures` leaves out the sample data, `--dry-run` shows what would be written.
Without the bin link: `node node_modules/@aurora/svelte/templates/cli.mjs`.

## How a bump reaches an app

1. Pull requests merge into Aurora `main`; after the next green night the release workflow
   publishes them as `vX.Y.Z`.
2. If the Aurora repository has a `CONSUMERS_TOKEN` secret, it sends a `repository_dispatch` event
   `aurora-released` with `client_payload.version` to each repository in its `AURORA_CONSUMERS`
   variable. Without it, an app checks on a schedule
   (`gh release list --repo <owner>/aurora --exclude-drafts --limit 1 --json tagName`;
   `--exclude-drafts` matters to a token with write access, and `gh release view` without a tag
   skips pre-releases, and every `0.0.x` release is one).
3. The app opens a pull request that runs `aurora-pin.mjs <version>` and `pnpm exec aurora-skills`;
   its own CI decides. Read the
   release notes: "At a glance" says what was wrong and is fixed and what differs on purpose, and
   each entry whether it is visible in apps (`fix`, `improvement`, `none`).
4. Rolling back is the same command with the previous version.

The release of the day is the latest one, so an app that looks for it on a schedule needs one
line. The nightly run starts at 21:17 UTC and often hours later, so look late in the morning, or
look again:

```sh
node scripts/aurora-pin.mjs "$(gh release view --repo <owner>/aurora --json tagName --jq '.tagName[1:]')"
```

## Later: npm

Once the packages are published to npm:

```json
{
  "dependencies": {
    "@aurora/svelte": "npm:@griase94/aurora-svelte@0.4.0",
    "@aurora/tokens": "npm:@griase94/aurora-tokens@0.4.0"
  }
}
```

`node scripts/aurora-pin.mjs 0.4.0 --registry npm` writes exactly this and deletes the Aurora
overrides and the recorded checksums (the registry's lockfile entries carry `integrity`). Import
names stay the same. If the npm scope differs from the one above, Aurora runs `pnpm scope:set <scope>`
first and releases; then apps pin with `--scope <scope>`.

## Styles

The kit's stylesheet entry carries the layer order and points Tailwind at the package's own files, so
an app imports it before Tailwind:

```css
@import "@aurora/svelte/css";
@import "tailwindcss";
```

Keep one copy of the shared runtime packages in Vite (`resolve.dedupe`, for example `svelte` and
`bits-ui`). The kit's peer list arrives with the kit import.

## Developing against a local checkout

To try an unreleased change in an app without committing anything, link the checkout into the app's
`node_modules`: point `node_modules/@aurora/<name>` (and the scoped name pnpm links internally) at
`<checkout>/packages/<name>`. The packages' repository `exports` point at their sources, so Vite
compiles them directly and hot reload works; add the checkout to Vite's `server.fs.allow`. Any
`pnpm install` undoes the link. Never commit a `link:` or `file:` dependency on Aurora; an app can
guard against that in CI.

## Account or scope rename

- Release URLs contain `<owner>`. GitHub redirects a renamed account's repository and release URLs
  (as long as nobody claims the old name), so existing lockfiles keep working. Re-pin once with
  `aurora-pin.mjs <version> --owner <new-owner>`; the tarballs and their checksums stay the same.
- The npm scope is independent of the account name. Aurora changes it with one command
  (`pnpm scope:set <scope>`) that its tests check (`pnpm scope:check`).

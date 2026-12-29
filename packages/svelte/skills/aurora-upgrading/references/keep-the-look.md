# Keep the look across an upgrade

Every release says, for each change of a look, what it was, what it is, and how an app keeps
the old one. `aurora-upgrade` applies that to the app, so an upgrade is one pull request that
looks as before, and each improvement is a small one of its own, with a picture.

## The commands

Run them in the app's folder, after the new version is pinned and the codemods have run.

| Command                  | What it does                                                                                                                                                                                                                               |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `plan --from <version>`  | Reads only. Lists what cannot stay, what a person has to do, what `apply` keeps, the codemods and the notes to read.                                                                                                                       |
| `apply --from <version>` | Puts the old look in place. `--from` is the version the app comes from; later runs read it from the record.                                                                                                                                |
| `check`                  | Reads only. Exit 1 when a kept look is missing, something is left for a person, the record is behind the installed version, or the app's Svelte cannot build a part of Aurora. It belongs in the app's CI.                                 |
| `offers`                 | The new looks the app holds back.                                                                                                                                                                                                          |
| `show <id>`              | One of them, with its whole note.                                                                                                                                                                                                          |
| `take <id>`              | Uses the new look and removes what kept the old one. It names a setting of `AuroraRoot` or `provideAurora` that was written by hand, an older look the app keeps and a value of the app's own that hide the new one: see to each yourself. |
| `keep <id>`              | Goes back to the old look.                                                                                                                                                                                                                 |
| `done <id>`              | You have done what was left for a person, or decided against it.                                                                                                                                                                           |

An id is `<note>.<n>`; the note's name alone means all of its changes. `<note>.do<n>` is no look:
it is something the app has to change in its own code, and only `done` takes it.

## What it writes

- `aurora-keep.css` beside the app's stylesheet, and its import right after
  `@import "@aurora/svelte/css"`. The app's own classes and its brand still win over it.
- `data-aurora-*` attributes on `<html>` in `src/app.html`.
- Props on Aurora's components, only where the app does not set them.
- `.aurora/looks.json`, the record of every decision.

Commit all of them. Do not edit `aurora-keep.css` or the record: `take`, `keep` and `done`
do, and the next run writes the file again, without your edit. Does a tool of the app unpack its stylesheet
from an older or another ref (a preview, a comparison)? It has to take every file `app.css` imports. Never start the record anew: it alone knows which props came from the command, and without
it `take` leaves them in the code as the app's own. Other places than `src/app.css`, `src/app.html` and `src`: pass `--css`, `--html` and
`--src` once, the record remembers them.

## Left for you

`apply` reads the code of the whole repository and of linked packages for the parts of Aurora it
names: a look of a part the app does not show, by itself or inside another, is not on this list
and nothing is written for it; it is named in one line as nothing to change for. So is a look that
another kept look answers. Where that is not certain, it asks. The lines that name a file and a
value come first. When the app's main brought new files, run `plan` again: a look it lists that was
"nothing to change for" before comes back with `keep <id>`.

`check` also builds every part of Aurora the app uses, with the app's own Svelte and its default
options, and names the one that does not build. It says so when it could not try. Did the lock file move `svelte` or `esrap` beside Aurora? Put them back;
an upgrade moves Aurora's own lines and what they require, nothing else.

`apply` and `check` end with these lines when no command can do it:

- **A sentence that starts with an id** (`tabs-look.2: Give each underline Tabs ...`): do
  what it says in the files named under it, or decide that the new look is fine. Where the old
  look cannot be kept in every place the app shows the part, take the new one everywhere: two
  looks of one part side by side are worse than either.
- **An id that ends in `.do1`**: a change of behaviour reaches the files and lines under it. Go
  through every one, then `done`. A place that is right as it stands stays, with a word in the pull
  request.
- **"with {...props}"**: look at the object that is spread. Does it set the prop? Then
  nothing is missing. Otherwise write the prop on the tag.
- **"as a value, not as a tag"**, **"in a script"** and **"may be Aurora's"**: find where the
  component is drawn and set the prop there.
- **"sets --au-... itself"**: the app already gave that part a look of its own, so the command
  left it alone. Does the file set it for every place the look shows? Then nothing is missing.
- **"reads at the top of the page only"**: the app gives a name its value further in, and the kept
  look does not see it there. Does the part show inside? Repeat the declaration the line gives, as it
  stands, beside the app's own. Does it not? Then `done`.
- **"calls provideAurora"**: write the setting into what that call is given. A prop on
  `AuroraRoot` would not reach the rest of the app.
- **"from an upgrade or from the app itself"** after `take`: the app had the same value of its
  own in that file, or the file moved. Take it off where the new look belongs.

A note's Find and Do count for a kept look too: read the note of each look you keep
(`show <id>`), a setting in the app's own code may have a new name.

After each: `pnpm exec aurora-upgrade done <id>`. Say in the pull request which ones you
decided against, and why.

## What cannot be kept

`plan` lists them first, each with its reason: the old look was a defect, the part is gone,
or it kept someone from using the page. Name them in the pull request, so nobody finds
them by surprise.

## See that nothing changed

The scan came with 0.60.0. An app that comes from an older version has no command to run ahead of the
upgrade: keep its old build in a folder of its own, and shoot that one as `before` once the new version
is pinned, but before `aurora-upgrade apply` writes its record. Then name the old version, or no note lies
between the two sides: `aurora-upgrade-scan compare --from <old version>`.

With two running builds, one before and one after the upgrade, the scan compares them page by
page. The app lists its pages once in `.aurora/surfaces.mjs` (`aurora-upgrade-scan --help` shows
the form).

```sh
pnpm exec aurora-upgrade-scan shoot --side before          # ahead of the upgrade
pnpm exec aurora-upgrade-scan shoot --side before --again  # what moves by itself is noise
pnpm exec aurora-upgrade-scan shoot --side after
pnpm exec aurora-upgrade-scan compare
```

- **"Not announced"**: a difference no release note explains. Find its cause before the pull
  request goes on: the app's own change, or a gap of the library (skill
  `aurora-reporting-gaps`).
- **"Possibly announced"** and **"Announced"**: read the note's sentence beside the measured
  values, and look at the picture. A note about a colour does not explain a height.
  "Possibly" also means content inside a card, a dialog or the shell that carries no mark of
  its own: it can be the app's.
- **"Not fully checked"**: the scan could not compare the pictures there, and its exit code
  does not count it. Look at both pictures yourself.

Take `before` again and the second round goes with it: run `--again` once more. A run whose
looks are all kept should end with "No difference to explain", on the pages and states it shows.

### A kept look is proven on the page

`check` reads files: it is green when the rule, the attribute or the prop is in its place, and it
never looks again at a look you kept by hand. It cannot see that another rule wins.

1. On the scanned pages a kept look that fails stands under "Not announced". Read that list with this
   in mind before you blame the app.
2. List the kept looks (`offers`, and those you kept by hand) whose part, or whose state (an error, a disabled
   field, an open menu), no picture shows. Give each a page in `.aurora/surfaces.mjs` whose `prepare`
   brings the state up, with `viewport: true` for anything open, and shoot both sides with `--only <name>`.
   Or open the two builds by hand, in Light and Dark, on a phone's and a desktop's width.
3. Compare the place as well as the size: a rule can bring back a mark's 16 px and leave it 2 px
   off its line.
4. It does not hold? Read in the browser which rule wins. A rule of the app's own: the person decides.
   A recipe without effect, or with half of it, is a defect of the library (skill `aurora-reporting-gaps`):
   the workaround goes into the app's own stylesheet, never into `aurora-keep.css`, and leaves when the
   look is taken. The pull request calls a look kept only once the page showed it.

## Later: take an improvement

1. `offers`, then `show <id>`: a new look can ask something of the code around it.
2. `take <id>`, and do what the note says. "May hold the new look back" names an older kept look or a
   value of the app's own that may be asked first. Look at the screens it is on. Where the new look does
   not show, the app has two looks of one part: take that one too, or name the app's value anew.
3. Open the screens that use the component at a phone's and a desktop's width, in Light and
   Dark, before and after. Show the person both pictures: a look is their decision.
4. Does the part look new everywhere, also beside its neighbours? An older look the app still keeps
   can set a value the new one reads, and it wins without a word. Run `offers` again: it names the parts
   of every look still kept. Read in the browser which `--au-…` the part's rules use, and search
   `aurora-keep.css` and the app's own styles for them. Show the person an older look that wins; they decide.
5. `check`, and one commit per look.

# Upgrade notes

One file per change an app must act on: what changes on screen or in behaviour that a type
check does not catch, how to find the app's sites, and what to decide. A pull request adds
`<slug>.md` here (slug: `a-z`, `0-9` and `-`) and never edits another pull request's file, so
parallel pull requests do not conflict.

One case is different. A release collects the pull requests of a day, and an app compares
releases. A pull request that changes a look again before a release had it edits the note that
announced it, so that `was` is the look of the last release and `now` the one that ships. A
look that is taken back before a release had it stays in the note as `"look": "same"` with its
`why`. No release has a note yet when `git tag --contains <the commit that added it>` prints no
version. Never rename a released note: the pack would list it again under the next release.

```md
# DateField shows the locale's order

- What changed, in one or two sentences, for an app.
- Find: `grep -rn "<DateField" src`.
- Decide/Do: what to change per site, and when to leave it.
- Check: what to look at once it is done.
```

- The first line is `# <what changes for an app>`, then a blank line, then the body. No other
  line starts with `#` outside a code fence.
- `Find:` leads to every way an app reaches the part, because a site it misses is lost without a
  word. Go through these and name a search for each that applies:
  - the component's tag, and a class or prop on it that the change answers. One wide expression
    (every `*Field` tag with a `bg-` class) is better than one that also asks for a second class;
  - a wrapper of the app's own that sets a hook the change reads or replaces (`--au-<part>-…`);
  - markup of the app's own that stands in for the part (`data-slot="…"`). Does the new look need
    an attribute the component sets by itself? Then the note names it as something such markup sets;
  - a test that reads the old name or value out of a source file. Codemods
    often miss it; search the test folders too, not only `src`.

  Before you push, try each search on a tag you made up for it, once on one line and once split over
  several (`grep -A6`).

- "Nothing to do in an app" is a claim about the app's tests too. Before you write it, or mark a
  note `silent`, compare the markup of the last release with the new one and ask what each of
  these finds now:
  - a search for a whole text. Testing Library's `getByText` compares one element at a time, so a
    value that stands in two elements now is not found any more;
  - a search by role, accessible name or label, and a selector for a `data-*` attribute, or for a
    tag or class an app has reason to use;
  - a test that expects something to be absent. Once its query finds nothing any more, it passes
    whether the thing is there or not: nothing turns red, and only the note can tell.

  Where one of them answers differently, the note says so with its `Find:` and a query that works on
  the new markup, tried against the component. Where only tests change, write that the app's code
  needs no change and its tests may. Such a note is not `silent`. A snapshot changes with any markup
  and is no reason for a note by itself; name it where the note has something else to say.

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

## The part a script reads

A change of a look ends its note with one block. The upgrade command applies its recipes in an
app, so an upgrade changes nothing people see until the app takes the new look. The look rule
(`node scripts/ci/look-check.mjs`, run it before you push) names every component of a pull request
whose markup, classes, styles, defaults or tokens changed and prints the block for those no note
names.

````md
```json aurora-entry
{
  "changes": [
    {
      "components": ["toggletip"],
      "look": "changed",
      "was": "On a touch screen the mark was 44 px high and made its row taller.",
      "now": "The mark keeps its size; an invisible target lies around it.",
      "keep": { "css": ":root { --au-toggletip-touch-box: 44px; }" },
      "design": ["overlays"]
    },
    {
      "components": ["styles"],
      "look": "same",
      "why": "A comment became a constant."
    }
  ],
  "do": [
    {
      "find": "\\bparseThing\\b",
      "what": "Show the field's error where the answer is \"malformed\"."
    }
  ],
  "codemods": ["<rule id>"],
  "regenerate": ["brand-css"]
}
```
````

- `components`: the folder names the look rule prints.
- `look`: `changed`, or `same` with a `why` that says what changed that nobody sees. It says
  nothing about behaviour: the prose does, and stays.
- `"silent": true` beside `changes`: apps have nothing to read here, so the note stays out of
  `known-changes.md` and the release notes. Only where every look is the `same`, an app runs
  nothing, and the text has no Find, Decide, Do or Check.
- `{ "skills": true }` as the whole block: no part of the library looks or behaves
  differently, the note is about the installed skills and their scripts. What the app has to do for them
  stands in the note's text; `aurora-upgrade` prints it with the notes a person reads.
- `keep`: the first of these that brings the old look back exactly: `css` (custom properties, or
  rules of the component's own stylesheet; the command puts them in the layer `aurora.components`,
  so they do not reach a look made of utility classes; they undo every property the new look
  added, on the parts around it too, so measure where a mark stands and not only its size), `root` (`data-aurora-*` attributes on
  `<html>`), `prop` (`component`, `name`, `value`, set where a call site does not set it; `unless`
  lists other props that already imply a value, such as a deprecated `variant`), `manual` (what a
  person does; `find` beside it is a regular expression for the places in an app, and an app
  without one is not asked (its styles are searched too, so a changed markup can ask for the
  selectors that reach into it); `settledBy` names the look that, once kept, leaves nothing to do, and
  `settledUnless` finds the places that go their own way all the same). Keep such an expression
  wide: a question too many costs a glance, a look it misses is lost without a word. A `--au-*`
  hook an app may have set further out, on `:root` say, goes into the value where that can say it (`var(--au-app-shell-nav-ink, var(--au-ink-2))`), else into `hooks`
  beside `css`: the command leaves it out in an app that sets it. `none` with a `why` only for a `defect`, a `removed` part or `accessibility`: the
  upgrade announces it as a difference nobody can turn back (R-KEEP-1 in `../CHARTER.md`
  says when each one holds).
  Prove a `keep` on the page before you push, since no check does it all: put the recipe where the command
  puts it (`css` into `@layer aurora.components`), open the part, and compare size, place and colour
  with the last release in Light and Dark. Utilities, every later layer and styles outside the layers
  win over that layer, whatever the specificity: there take a hook, `root`, `prop` or `manual`. Most
  components write their own style block into the same layer. Against such a rule the specificity
  decides, and the scope class Svelte adds counts, so make the recipe's selector the more specific one. Where both are equally
  strong the stylesheet that loads last decides, often the part's:
  `tests/unit/upgrade-notes-keep.test.ts` refuses a recipe as strong as a rule of the part that sets
  the same property on the same element, and keeps a list of the ties that
  decide nothing or are still open.
- `story`: the story that shows the change. `design`: the topics a design document has to read
  again.
- `do`: what an app has to change in its own code because of a change of behaviour, where a search
  can name the places. `find` is a regular expression, `what` one sentence. In an app where it
  finds something, `aurora-upgrade` names every file and line (scripts in `.mjs` and `.cjs` and config files aside) and its `check` stays red until
  `done <note>.do1`; in any other app it asks nothing, unless some of that app's code is not there to be read. So keep the search narrow, the other way
  round than beside `keep`: it names what has to change, not what may. It stands
  beside `changes`, or alone where nothing looks different. What a codemod can do is a codemod;
  what only some places need, and no search can tell which, stays in the text.
- `codemods`, `regenerate` (`brand-css`, `message-pack`): only what an app must do.
- `scripts/upgrade-entries.mjs` holds the format.

# The gap record

One gap is one folder in the app, `.aurora/gaps/<slug>/`. `gap.json` is the whole record; every
other file is made from it.

```
.aurora/
  .gitignore            written by `gap new`: shots and built pages stay out of git
  private-terms.txt     words that must never leave the app, one per line
  settings.json         optional, set by the person, never by an agent: `"filing"`, `ask` or `reviewed`
  skill-notes.md        notes on skills that misled (see the skill's last step)
  gaps/<slug>/
    gap.json            status, the app's context, the draft
    demo.html           optional: a neutral sketch, HTML and CSS only
    shots/              renderings of the app's own screen (git-ignored)
    issue.md            written by `gap check`: the exact text that would be filed
    presentation/       written by `gap present`: the page for the person (git-ignored)
```

## gap.json

`gap new <slug> --kind <kind>` writes this file with every field of the kind, empty. Fill it;
never add a field of your own (`gap check` refuses unknown fields, so a typo cannot hide a
section). `--from <file.json>` takes `summary`, `private` and `public` from a file you wrote
before, in the shape below, and says at once what is missing; delete that file afterwards, it
holds the private half.

```jsonc
{
  "schema": 1,
  "slug": "disclosure-in-place",
  "kind": "request", // request | change | defect | refinement | skill
  "status": "draft", // set by the commands, never by hand
  "lang": "en", // the person's language, a short tag: the page's chrome and `summary` use it
  "target": { "repo": "<owner>/aurora" }, // read from the installed package
  "aurora": { "version": "0.31.0" },

  // For the person, in their language. Shown on the page, never posted.
  "summary": {
    "title": "…", // at most 80 characters: the gap, not the fix
    "oneLine": "…", // at most 220 characters: what is missing and what apps do instead
  },

  // The app's context. Never leaves the app; the hosted page leaves it out. Everything
  // else on that page is checked, the slug too: name the gap, not the app's screen.
  "private": {
    "screen": "…", // which screen, in the app's own words
    "asked": "…", // what the person asked for
    "files": ["src/…"],
    "learnings": [], // ids of the app's own notes this gap came from; may stay empty
    "workaround": { "what": "…", "where": "src/lib/…:12" },
    "shots": [
      {
        "file": "shots/phone.png",
        "width": 390,
        "theme": "light",
        "caption": "…",
      },
    ],
  },

  // The draft. English, general words, made-up data. This is what would be public.
  "public": {
    /* the fields of the kind, below */
  },

  // One sentence on what a stranger could tell from issue.md about where it came from.
  // Written by `gap read <slug> "<sentence>"`, at most 240 characters, together with
  // `strangerReadHash` (the draft it was read against). Never write either by hand: an
  // edit of the draft afterwards makes `gap present` ask for the read again.
  "strangerRead": "",
}
```

The commands add fields of their own beside `status`: `gap check` writes `scrub` (what it
looked for and found), `missing` (what triage will ask for) and `hash` (of `issue.md`);
`gap present` writes `presented`. They are results, read by the page; never fill them by hand.
A second `gap check` of an unchanged draft changes no file. `aurora.version` is the version the
gap was found on: `gap status` says when the app has moved on since, and the gap wants one more
look there before it is filed.

## The draft, by kind

A field marked **required** must be filled before the draft can be presented. Of the others,
the ones triage needs for this kind become "triage will ask for" on the page when empty: fill
what you know, leave the rest empty instead of inventing it.

No field may hold a heading line (`## …`, `### …`): it would become a section of the issue.
`gap check` names the field. Inside a code fence it is code and passes.

What `gap check` looks for: the app's name, the private terms, routes, paths, addresses,
mentions and references. A route written without its leading slash (`clients/new`) reads like
"and/or", and a bare host (`intra.example`) like a prop, so neither is found: private words
belong in `.aurora/private-terms.txt`. A term is found as a word of its own, in camelCase
(`ZebraCard`), and when markup or an invisible character splits it.

A demo loads nothing: no `<meta>`, `<link>` or script, no address, no `url(` and no backslash;
`href` holds only a `#fragment`. The page gives its copy a character set.

### Shared by the kinds

| Field        | Becomes the section | Write                                                                                                |
| ------------ | ------------------- | ---------------------------------------------------------------------------------------------------- |
| `title`      | the issue title     | `<Component or family>: <what is missing or wrong>`, at most 90 characters                           |
| `component`  | (title, labels)     | the component or family the gap belongs to, as the library names it                                  |
| `useCase`    | Use case            | **required.** Who needs to do what, on which kind of screen, how often. The task, not the solution   |
| `tried`      | What was tried      | **required.** One entry per existing component or composition: `component`, `what`, `verdict`, `why` |
| `acceptance` | Acceptance checks   | lines that can be checked: a test, a story, a rendering (not for `skill`)                            |
| `demo`       | Demo                | `"demo.html"` when the folder has one (not for `defect` and `skill`)                                 |

`verdict` is one of `lacks` (the right component, missing a part or prop), `bends` (it could be
forced, by overriding classes, copying markup or wrapping behaviour), `wrong-job` (its page says
it is for something else). A component that covers the case has no entry here: then there is no
gap. For `defect` and `skill` an entry needs only `what`; `gap check` writes the other fields of
an entry in, empty, and they stay so.

### request (a component, part or capability that does not exist)

`layer` (**required**: `core`, `brand`, `product`, or `unsure`), `anatomy` (**required**: parts as
`{ n, name, role, optional, layout, children }`; `layout: "row"` lays children side by side),
`states` (`{ name, shows }`), `api` (`{ code, props: [{ name, type, default, does }] }`),
`accessibility` (lines), `responsive`, `content`, `decisions`
(`{ question, options: [{ key, what, why, recommended }] }`; `key` is `a`, `b`, `c` in order,
because triage reads the options by those letters; `why` on every option, since each must be
one a good designer could defend), `size` (`s`, `m`, `l`), `upgrade` (`{ breaking, notes }`: here
`breaking` is `true` or `false`, not one of the words a `change` takes).

Where each field stands, on an invented part. The other kinds use the same shapes:

```json
{
  "public": {
    "title": "SplitAmount: one amount shared between several people",
    "component": "SplitAmount",
    "useCase": "Someone who paid for a group divides the amount between its members. A few times a month, on a phone, right after the entry was saved.",
    "tried": [
      {
        "component": "MoneyField",
        "what": "One field per person",
        "verdict": "lacks",
        "why": "Nothing keeps the shares equal to the whole while one of them changes."
      }
    ],
    "layer": "core",
    "anatomy": [
      {
        "n": 1,
        "name": "Row",
        "role": "one person with their share",
        "layout": "row",
        "children": [
          { "n": 2, "name": "Name", "role": "who pays the share" },
          { "n": 3, "name": "Share", "role": "the amount, editable" }
        ]
      },
      {
        "n": 4,
        "name": "Rest",
        "role": "what is not shared out",
        "optional": true
      }
    ],
    "states": [{ "name": "Even", "shows": "Equal shares, no rest" }],
    "api": {
      "code": "<SplitAmount total={4800} bind:shares {people} />",
      "props": [
        {
          "name": "total",
          "type": "number",
          "does": "The whole, in minor units"
        }
      ]
    },
    "accessibility": ["Each share is named by its person"],
    "acceptance": ["A story shows a rest of one cent"],
    "decisions": [
      {
        "question": "Who takes the odd cent?",
        "options": [
          {
            "key": "a",
            "what": "The first person",
            "why": "Needs no question",
            "recommended": true
          },
          {
            "key": "b",
            "what": "The person who paid",
            "why": "Feels fair to the others"
          }
        ]
      }
    ],
    "size": "m",
    "upgrade": { "breaking": false, "notes": "" }
  }
}
```

### change (something that exists should do more or differ)

`breaking` (**required**: `no`, `default`, `name`, `unsure`), then `api` (for a component:
the prop or part as it would be written), `anatomy`, `states`, `accessibility`,
`responsive`, `content`, `decisions`, `size`, `upgrade`.

### defect (it does not work as its page or the charter says)

`version` (**required**), `component` (**required**), `useCase` holds what happens and what
was expected, `tried` holds the steps (`what`) and the smallest snippet, `defectKind`
(**required**: `behaviour`, `accessibility`, `layout`, `visual`, `types`, `docs`), `environment`.

### refinement (it works but looks or feels off)

`componentState` (**required**: the story, state or variant where it shows), `decisions`
(**required**: the alternatives, each one a good designer could defend, one recommended),
`reach` (**required**: `preset`, `default`, `token`, `unsure`; take `unsure` when none of the
others is right), `accessibility`.

### skill (an Aurora skill misled an agent or lacked something)

`skill` (**required**: name and version), `useCase` (the task, in general words), `tried`
(one entry: what the skill said, quoted, and what the agent did), `right` (**required**: what
turned out correct and how you know), `fix`.

## Length limits

`gap check` enforces them, because the page is read at a glance: `summary.title` 80,
`summary.oneLine` 220, `public.title` 90, a `tried[].why` 240, a `states[].shows` 160, a
decision option's `what` 120. Longer thoughts belong in `useCase` or the API sketch.

## Status

| Status         | Set by                              | Means                                                                                                                                                                      |
| -------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `draft`        | `gap new`                           | being written                                                                                                                                                              |
| `presented`    | `gap present`                       | the page exists for exactly this text, not for an earlier one                                                                                                              |
| `filed`        | `gap file`, `gap filed`, `gap join` | an issue stands for it, and `issue` holds the URL: filed on the person's yes, by them, or after a review where the setting allows it; with `joined`, somebody else's issue |
| `kept-private` | `gap keep`                          | the person decided it stays in the app                                                                                                                                     |

`gap present` writes `presented`: the hash of the text the page shows, the time, and where
the page was built. `gap file --approved '<words>' --shown <hash>` files only while that hash
is the draft's, and writes `approval` before it posts: the person's words as quoted, the
time, and the hash of the text they covered. An answer goes the same way, tied to the hash
of the answer's own text, and adds an entry to `replies` (`posted` says whether GitHub took
it; `"by": "person"` stands for an answer the person sent from their own terminal). The words of a
yes are refused when a note in the app holds them (from four words on): they have to come from the conversation. Where `.aurora/settings.json` says `"filing": "reviewed"`,
`gap file --verified '<how>' --reviewed '<what>' --shown <hash>` writes `review` in place of
`approval`: both sentences, the time and the hash. `gap keep` removes either. All of this stays in the app: no page and no issue
carries it.

`gap status` shows each filed record with its issue's state and what that asks of the app: a
question that waits for an answer, closed as done, or closed without a change (declined, or a
duplicate of another issue). A closed issue is not yet a release: read the release notes
(`aurora-skills notes <from> <to>`), move to the version that carries the change, remove the
workaround, then delete the record's folder. The issue keeps the history. What to do with a
declined gap or a duplicate is step 10 of `aurora-upgrading`.

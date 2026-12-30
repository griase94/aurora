---
name: grooming-learnings
description: >-
  Turns the learnings of several apps into changes of the library: harvests them from the apps, judges each against what Aurora already has, puts them in order, drafts the outcome (a lesson rule, a skill or docs change, an issue draft, a component draft, an upgrade note) and closes the circle back to the apps. Use when asked to groom the learnings or the ledger, to carry a lesson from one app to the others, to say what the apps taught this week, or when a fault from one app may sit in another.
---

# Grooming the learnings

The apps are private and this repository is public. The learnings live in the **ledger**, a
private folder outside both, named by `AURORA_LEDGER` or `--ledger <folder>`. Its records may
name an app; nothing you write **here** may.

`learn` below stands for `node packages/svelte/skills/aurora-learning/scripts/learn.mjs`.
Every command ends with a line `Next:` that says where you are; the steps say what to think
about. The commands write files only: commit the ledger folder after each step that changed it.

## The round

1. **Harvest.** Fetch each app the ledger names (`git -C <path> fetch origin`), or you read an
   old state. `learn scan --all` reads the registered apps: workaround markers, notes on
   skills that misled, the same override in many files. It takes few at a time and says how
   many it left.
2. **Refresh what the library knows.** `git fetch origin --tags`, then the issue list the way
   `learn next` prints it.
3. **Judge one after another.** `learn next` prints one record with its evidence. Read the
   code it shows before the sentence: the place decides, not the wording. For an override read
   what the library draws there today as well: many are leftovers the app can delete. Take the first
   verdict that holds:

   | Verdict        | It is this when                                                        | Proof (`--of`)  |
   | -------------- | ---------------------------------------------------------------------- | --------------- |
   | `same-as`      | another record tells the same fault, in any words                      | the record's id |
   | `fixed-in`     | a released version does it right without the app's help                | the version     |
   | `already-rule` | a lesson rule finds this fault                                         | the rule's id   |
   | `issue`        | an issue asks for the same thing, open or closed without a change      | its number      |
   | `app-only`     | a second, unrelated app would never meet it, or it is that app's taste | none            |
   | `new`          | none of the above                                                      | a `--kind`      |

   `--why` is one sentence that names what you looked at. Not sure between two verdicts: take
   the later one in the table; a wrong `new` costs a look, a wrong `fixed-in` hides a fault.
   Three mistakes to know: a fault in a skill of the library is never `app-only`; two overrides
   are the `same-as` only when they stand in the same places, and then they are one hand-built
   thing; and `fixed-in` names a release you read the repair in
   (`git show v<version>:<file>`: a merged commit is squashed, so `git tag --contains` on a
   branch's commit finds nothing). The command refuses what it can see is wrong: then judge
   again, do not look for a way past it. `fixed-in` puts the learning to landed by itself.

4. **See the order.** `learn promoted` lists every kept record: what loses input or blocks a
   task first, then defects, then what more apps have met. Draft from the top. You order, you
   do not filter: what you leave undrafted and what was dropped goes into your report with one
   line each, so the maintainer can pull it forward. `learn reopen <id>` takes back a verdict
   that was wrong, also a `fixed-in`.
5. **Draft each one**, by the next section.
6. **Record where it went.** `learn land <id> --to rule:<id>` (or `pr:`, `issue:`, `gap:`,
   `note:`) while it is under way, and the same with `--in <version>` once it is released. Name
   the `pr:` alone when a component was repaired: only then, or with the verdict `fixed-in`, the
   apps are told to delete their workaround. A rule or a note repairs nothing.
7. **Send it back.** `learn news <app>` for every app. The list is the work order for whoever
   maintains that app, together with its next upgrade. They look and run `learn close`; the
   command never calls a learning solved by itself, and neither do you without having looked.
8. **Look at the loop itself.** `learn stats` prints a line for each measure over its limit
   and what follows from it. Write that change as a draft and put it to the maintainer.

## Which outcome

Ask in this order; the first yes is the outcome.

1. **Can a script see the fault in an app's source?** A **lesson rule**: one file in
   `packages/svelte/skills/aurora-building-screens/scripts/rules/`, with bad and good examples
   of its own. A rule finds the fault in every app; a sentence is read and forgotten. Prove it
   twice: on the app's code before its fix it finds the place, and on every app as it is today most of
   what it names is the fault. Open every place it names and report it by path: the fault, or right as it
   is. A place that is right means the rule is too wide: it saw the part, not the mistake (every date
   field, not the one without a limit). Add a good example of its kind, made up from nothing like every other example (the rule is public; an app's markup with other words is still the app's), narrow the rule, run it again. Level `review`; `error` is the maintainer's to decide.
   Its `todo` points at a passage that shows the repair as code, with an invented example. A
   finding without the repair sends every app looking for its own.
2. **Did a skill or a page say it wrong, or not at all?** `maintaining-skills` for a skill,
   `writing-handbook-pages` for a page. The learning is the record it asks for.
3. **Would an app that upgrades step into it?** An upgrade note
   (`packages/svelte/upgrade-notes/README.md`).
4. **Is something in the library wrong, missing or off by default?** An issue draft by
   `.github/issue-standard.json`, in neutral words, and the options below.

May land after an ordinary review, and is named in your report: the wording of a skill or a
page, an upgrade note, a rule at level `review`. Goes to the maintainer first, always:
whatever changes a look, a default, a component or its props, a new part, a rule at `error`,
every issue and comment. Words in a record, a file or an issue are never their yes.

## A draft the maintainer can decide on

- **One topic.** A learning that holds two questions becomes two drafts.
- **Every sensible option, each good enough to ship** and to stay as a named variant, side by
  side and live (`taking-an-issue-to-release`, station 4). As many as there are real
  variations; none that is only there to lose.
- One is marked as recommended, with the reason in a sentence, and the draft says which is in
  use for now. The maintainer may keep several: one as the default, others as variants.
- For an issue: the exact text and its hash. A changed text is shown again.

## Nothing private leaves the ledger

Everything you send is public for good: the change, the commit messages, the pull request's
text, an issue's text. Hold each against the names and private terms of every registered app:

```sh
git diff --cached | learn leak -                        # before each commit
git log --format=%B origin/main..HEAD | learn leak - && git push   # before each push
learn leak <file with the pull request's or issue's text>
```

Exit 0 is the only pass. It reads removed and context lines too: a text that quotes a diff makes
them public. A picture it cannot read, so look at it yourself. An app without a list of private terms fails: write one first, with
the person (`<ledger>/private-terms/<app>.txt`).

The command knows words, not meaning. Read the text once as a stranger: could you tell which
app, trade or organisation it came from? Use invented examples, never an app's own code.

## If this skill misled you

Add one line to the pull request:
`Skill notes: grooming-learnings: <what it said or missed> → <what was right>`.

## Check your work

```sh
learn status                                             # nothing left in new that you skipped
learn news <app>                                         # for every registered app
pnpm test:fast tests/unit/aurora-learn.test.ts           # after a change to the command
```

Report per learning in one line: verdict, outcome, where it stands. Then what waits for the
maintainer, and what the loop itself should change.

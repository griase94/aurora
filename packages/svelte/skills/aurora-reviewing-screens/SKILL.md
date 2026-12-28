---
name: aurora-reviewing-screens
description: >-
  Reviews an app screen built with the Aurora design system (@aurora/svelte) and reports findings with file and line, the rule, a severity, and whether the cause is the app's or the library's: hand-rolled parts the catalogue has, components used against their card, the screen rules (layout, pinned regions, forms, toasts, dialogs, lists, empty states), tokens and direction, and the rendered look at five widths in Light and Dark. Use when asked to review, audit or sign off a screen, a page or a pull request in an app that uses @aurora/svelte, to say whether a screen is "on Aurora" or "polished", or before handing over a screen you built yourself.
---

# Reviewing a screen

A review answers three questions, in this order: is the screen made of the right parts, are
they used the way the library means them, and does it hold when rendered. It ends in a report.
Fix nothing while you review, unless the task says "review and fix": a fix changes the thing
under review, and the second half of the screen then gets a tired reviewer.

The rules themselves live in `aurora-building-screens`; this skill is how to hold a screen
against them.

## 1. Scope

The files of the change (`git diff --name-only <base>...HEAD`) or of the screen: its route
folder and what it imports from the app. A nested route (the detail page under a list) is a
screen of its own unless the task names it; say in the report what you left out. Read from the
task or the pull request what a person does on this screen; every later judgement ("is this
the main action?") depends on it. With pictures or a browser at hand, look before you read any
code, the phone first, and write down the three things that catch the eye: once you know the
code you no longer see the screen as a stranger does. For a screen you built yourself start a
fresh agent with this skill; when you cannot, review it and say in the report that nobody else
looked. A file of the change that is no screen (a test, the root
layout, the HTML template, a record) is read for what it does to screens, such as a setting
at the root or a global style, and not reviewed as one.

## 2. Parts

Go through the screen part by part: every control, list, message and overlay.

- **Hand-made?** The basic parts are the library's: the app's frame and navigation, the page's
  frame, lists, tables, fields, buttons, overlays, feedback, status, cards, meters, pickers. One
  the app draws itself is a finding, also when it looks right: `pnpm exec aurora-skills choose
"<what the part does>"` names what replaces it. Nothing in its table fits: a gap candidate too (step 5).
- **The app's own?** Such a part puts Aurora's parts together for the app's subject, and its file
  says in one line why it is the app's. Anything else under that name is a finding, but for two:
  what came with a template, and a stand-in under `aurora-workaround` for a kind of control Aurora
  does not have (a signature).
- **The right one?** `pnpm exec aurora-skills component <Name>`: hold the use against "not
  for" and against the rows of its decision table. A component doing a job its card rules out
  is a finding; quote the line.
- **Bent?** Classes or CSS that fight the component (a colour, height or radius forced over it), a
  copy of its markup, a wrapper that changes what it does. A finding, and its source is the rule
  `part-restyled` (copy, wrapper: "Basic parts are the library's"); a real shortfall behind it is a gap
  candidate too. A look a setting would give (a quieter outline) names the setting (`aurora-theming`).
- **Chosen?** Before you call a look a defect, read the app's own record of design
  decisions where it keeps one (a decisions folder, an ADR, a design log). A look the owner
  picked is no finding; say that it is a pick, and name the record.
- **Deprecated?** A component or prop its card marks deprecated is a finding, with its replacement.
- **Workarounds.** Every `aurora-workaround` comment names a gap or an issue; one whose fix
  the installed version already ships is a finding.
- **From a template?** A file whose first line says `aurora-template: <id>@<version>` is a
  copy of a shipped screen: hold it against `pnpm exec aurora-templates show <id>`. A
  sentence of the sample copy, a made-up name or the fixtures still feeding the screen is a
  finding. A stand-in listed under the template's "Known gaps" is none.

## 3. Rules

```sh
pnpm exec aurora-skills check-screen <files>
pnpm exec aurora-codemods --rule logical-direction --check <files>
```

Every `error` is a finding. Every `review` line needs your judgement: right as it is (say
why), or a finding. The codemod check has no levels: each file it would rewrite is one minor
finding. Then take the rule table in `aurora-building-screens` and, for each rule
this screen touches, read its reference and hold the screen against it. The rules that hold everywhere
(basic parts, tokens, the app's words, English names, logical direction) are checked on every file.

The commands read markup. What a form does with a value they cannot see, so follow one value
of every form from its field to the save: when the bound value moves (some fields hand it on
only when the entry is finished), what happens to an entry the field cannot read, and what
stands between that and the save: `novalidate` on the form, `formnovalidate` on a button, a
guard against leaving that only compares bound values. A save that can go out with a value
the person did not see is a blocker.

## 4. Rendered

Open the screen in a browser at 390, 744, 1024, 1440 and 3440 px, Light and Dark, and once at
320 px, and go through the list under "Check your work" in
`aurora-building-screens` (sideways scroll, pinned bars to the end and back, keyboard only,
every state once). A review adds what a checklist cannot:

- **One main action.** What caught the eye first (step 1) is what the person came to do; a
  second loud element competes with it.
- **Calm.** No border inside a border, even spacing between like things, nothing cut off or
  floating in an empty field.
- **The phone is its own layout**, not the desktop squeezed: main action in reach, nothing by hover
  only. **The tablet uses its room**: no phone blown up, no desktop with its columns crushed.
- **The very wide window is decided**, not the desktop stretched: the extra room is a
  content width, columns or a pane. Text that runs across the window or content stranded in
  a corner is a finding like a break on the phone.
- **One voice.** One language, the app's wording, no placeholder text left.

Without a browser the review covers the code only. Say so in the report's second line, and
list what was not looked at; never report a rendered check as passed from reading markup.
Stills somebody else took count for what they show, named by width, theme and state, and
never for what moves: focus, scroll, a pinned bar.

## 5. Whose is it?

For every finding decide: **app** (the screen uses the library wrongly, or builds what the
library has) or **library** (the component cannot do it, does it wrong, or looks off by its
own default). The test: would another app that uses the component as its card says hit the
same thing? A library cause is never patched silently in the screen. In a review it is a
line under "Gap candidates" and nothing more; whoever acts on the report takes each one
through the skill `aurora-reporting-gaps`, which decides whether it is a gap and gives the
screen its one marked workaround. "Review and fix" does that right after the report.

## The report

```text
Verdict: ready | ready after fixes | not ready
Looked at: <widths and themes> | code only
Findings, most severe first:
  <severity>  <file>:<line>  <what is wrong, and for whom it fails>  [<rule or card line>]  app | library
Found outside the change: <older findings in files the change did not touch>
Gap candidates: <one line per cause>
For the owner: <a look nobody has picked, as a question>
Not looked at: <what the review could not cover>
```

- **blocker**: a person cannot finish the task or loses input; a control without a name, a
  keyboard trap, content under a pinned bar; an `error` of `check-screen`.
- **major**: a wrong or hand-rolled part, a bent component, a screen rule visibly broken.
- **minor**: polish, a stale workaround, a `review` line you would change.

A blocker means "not ready"; majors only, "ready after fixes". A finding you cannot tie to a
rule, a card line or a concrete failure for a person is an opinion: leave it out or mark it
as one. A finding keeps its severity when it needs a rare input or is older than the change
in a file the change touches: write `rare` or `older` beside it, so whoever acts can order
the work. A look nobody has picked yet is no finding but a question for the owner, on its
own line.

## If this skill misled you

One line in `.aurora/skill-notes.md`: the skill, the Aurora version, what it said or left
out, what was right. Only when something went wrong.

## Check your work

- Every finding has a file and line, what fails for whom, its source and `app` or `library`.
- The two commands ran on the reviewed files; their exit codes are in the report.
- The verdict follows from the most severe finding, and "Looked at" says what you really saw.

## Sources

- The screen rules and their references: the skill `aurora-building-screens`.
- The API charter, `node_modules/@aurora/svelte/CHARTER.md`.
- Focus not obscured: https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum
- Target size: https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced

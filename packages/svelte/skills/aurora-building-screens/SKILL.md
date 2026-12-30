---
name: aurora-building-screens
description: >-
  Use when you build or change anything people see in an app on the Aurora design system
  (@aurora/svelte), one message or one bar as much as a whole page: a list, table, form, filter,
  search, dialog, sheet, toast, empty or no-results message, sticky or see-through bar, page
  layout. Starts whole screens from a shipped template (`aurora-templates`), picks parts from the
  shipped catalogue (`aurora-skills choose`) instead of drawing them by hand, keeps the state of
  lists in the URL, and ends with the check from phone to very wide. A review of a finished
  screen is the skill aurora-reviewing-screens.
---

# Building screens with Aurora

A screen is done when it is made of Aurora parts used the way the library means them, and it
holds from a phone over tablets to a very wide window. This skill gives the screen rules; the
component APIs are in the package: look them up, never guess a prop.

## Before you write markup

A new screen, or one somebody rejected, starts with a few lines of words: whose question it answers,
in which order, the one act, its states. A rework of a whole screen starts with a critique of what is there
(`aurora-reviewing-screens`); its findings are the list. Arrange the phone first, as a layout of its own.

1. **Read the package's own notes once per task:** `node_modules/@aurora/svelte/AGENTS.md`
   (imports, styles, the API charter in short).
2. **A whole new screen starts from a template when one fits.**
   `pnpm exec aurora-templates list` prints every shipped screen with its "use when": read
   them all, they are few. Compare what a person does on the screen (hand in one thing with a
   photo and an amount), not the subject of your app. A template fits when its "Use when"
   describes this screen and no line of its "Not for" does
   (`pnpm exec aurora-templates show <id>` prints both). One that fits is taken step by step
   as [templates.md](references/templates.md) says. One that nearly fits is not bent into
   shape: build from parts, and read its source for how it puts them together.
3. **Choose parts from the catalogue, not from memory.**
   `pnpm exec aurora-skills choose "<what the person does, in plain words>"` prints the
   decision table of the matching family and the nearest components with when to use them.
   Answer the table's questions and take the first row that fits; a question the task does
   not answer is a question for the person, in the table's words.
   `pnpm exec aurora-skills component <Name>` prints one component's card: its import, use
   when, not for, instead, what to ask first, every prop with the values it takes, and an
   example. Read it before you write the tag, for each component you use. The exact types are
   in `node_modules/@aurora/svelte/dist/**/*.d.ts`.
4. **Import only through entries:** `@aurora/svelte/<family>`, never a deep path or a `.svelte` file.
   No part does the job? "When the library falls short" comes before you build anything.
5. **The root is set once:** `AuroraRoot` (or `provideAurora`) at the app root with
   `locale`, `timeZone`, `currency`, `messages` and, in SvelteKit, `router={sveltekitRouter}`
   from `@aurora/svelte/sveltekit`. Sheets, lists and Back handling read it. A literal
   locale or currency inside a screen is a bug. Density and form rhythm are set there
   too; the mode and a look axis (`data-aurora-edges`) stand on `<html>`, beside the
   brand. A screen sets none of them for the whole app; when one part of it may differ is in the
   skill `aurora-theming`.

## The screen rules

Read the reference (why, parts, worked example) for every rule your screen touches. A person who wants
it otherwise hears the reason, then decides; a comment on the line before says what they decided (`aurora-check-ignore <id>: …` where `check-screen` reports it).

| Rule                   | In short                                                                                                                                                                                                                          | Reference                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Layout                 | one main column; container queries, not viewport breakpoints; logical start and end                                                                                                                                               | [layout.md](references/layout.md)                 |
| Pinned regions         | a sticky head or a pinned bar is opaque, since text that shows through makes bar and rows unreadable, and flush with its scroller's edge; nothing readable under, over or beside it; it never moves at the scroll end             | [pinned-regions.md](references/pinned-regions.md) |
| Forms                  | every control labelled and wired by `Field.Root` or `FieldGroup`; errors on the field; the room between fields is the form rhythm; `FormFooter` says what is missing instead of a disabled submit; native `name` on every control | [forms.md](references/forms.md)                   |
| Toasts                 | the tone follows what happened; a toast the person must act on stays, feedback closes itself; an input error stands on the field and gets no toast beside it                                                                      | [toasts.md](references/toasts.md)                 |
| Dialogs                | a dialog that holds typed input switches its drag off (`ConfirmDialog` and `alert` never drag); `pending` while a request runs; `alert` for destructive confirms                                                                  | [dialogs.md](references/dialogs.md)               |
| Lists and tables       | search, filters, sort, page and view live in the URL through the list query; never write those parameters by hand                                                                                                                 | [lists.md](references/lists.md)                   |
| Empty states           | `headingLevel` always; `live` only for one the person's own search produced with no result line above it                                                                                                                          | [lists.md](references/lists.md)                   |
| Behaviour with a range | a lifetime, delay or density takes the library's named values first; a custom number only with a reason in a comment                                                                                                              | [toasts.md](references/toasts.md)                 |

Five rules hold everywhere:

- **Basic parts are the library's:** the app's frame and navigation, the page's frame, lists,
  tables, fields, buttons, overlays, feedback, status, cards, meters, pickers. The app draws none of
  them. A part of its own puts Aurora's parts together for the app's subject (an invoice row, a shift
  card), and the first comment of its file says in one line why it is the app's.
- **Tokens, not values.** Colours, radii, spacing, durations and control heights come from
  Aurora's tokens and size props (`size="sm|md|lg"`), never a hex value, a pixel height or a
  hand-written duration: tokens follow the app's brand, density and dark mode; values do not.
  Find one by its purpose in `node_modules/@aurora/tokens/AGENTS.md`. The stylesheets also
  carry old names, such as `--muted-foreground`: a current colour starts with `--au-`.
  A screen that should look different (calmer, denser, another colour) changes a setting,
  not a value: the skill `aurora-theming`.
- **Words come from the app.** Visible text, labels and `aria-label`s are the app's copy, in
  the app's language and voice (look at its existing screens); Aurora's own words come from
  its message pack, set at the root, so a screen never mixes two languages.
- **Names are English,** as Aurora's are, whatever language the screen speaks: ids, keys, parameters,
  variants, files, tests. The names the app already has stay, and its own notes on naming win.
- **Logical direction.** `ms-`/`me-`/`ps-`/`pe-`/`start-`/`end-`/`text-start`, never
  `ml-`/`mr-`/`left-`/`right-`/`text-left`. Right-to-left languages mirror the layout only this
  way. Direction-specific CSS uses a `[dir="rtl"]` ancestor selector, never `:dir()`.

## When the library falls short

Before you work around a missing part, a wrong default or a bug, load `aurora-reporting-gaps`: most
"gaps" are a component used against its card. For a real one write its record first (`gap new`), then
take the first of these that does the job, in ONE place (a named constant, helper or wrapper) under that skill's `aurora-workaround: …`:

1. a setting of the library: a prop, a size, a density, a look axis;
2. another part, or several put together;
3. for a kind of control Aurora does not have at all (a signature, a seat plan, a colour picker), one of
   the app's own: it works with the keyboard alone, has a label, posts under a native `name`;
4. for a `defect` that hides or breaks something, one CSS rule. A look you miss is no defect;
5. nothing: the screen goes without that piece and the hand-back says so. A screen that is no use without it is the
   person's decision, with the gap's page beside it. A look they asked for and no setting gives (a striped list, a round
   button) is their decision too: paint nothing, and ask in the hand-back whether to go without or to report the gap.

A copy of a part's markup and a basic part of the app's own "until then" are never on the list.

## If this skill misled you

One line in `.aurora/skill-notes.md`: the skill, the Aurora version, what it said or left out, what was right. `aurora-upgrading` offers these notes to the person at the next bump.

## Check your work

Run these from the app's root on the files this task created or changed (`<files>`); each
must pass before the screen is done:

```sh
pnpm exec aurora-skills check-screen <files>
pnpm exec aurora-codemods --rule logical-direction --check <files>
```

A finding in a file the task did not touch is older than the task: list it in the hand-back and
leave the fix to a change of its own. Run both on `src` once to see that list.

plus the app's own type check (its `check` script, `svelte-check` or `tsc`; none: say so in your
hand-back) and build. (No bin link, or nothing installed: `scripts/check-screen.mjs` in this skill's folder, plain Node.)
`check-screen` exits 1 on a finding marked `error` and lists `review` findings that need a
person's judgement: answer each one in the code (fix it, or leave a one-line comment that
says why it is right). [checks.md](references/checks.md) has the waiver's form, and how the app
adds a rule of its own when a mistake comes back.

Then look at the screen, in a browser, at **390, 744, 1024, 1440 and 3440 px** (phone, tablets
of 744 × 1133 and 1024 × 1366 used with a finger, laptop, 3440 × 1440), Light and Dark, and once at
320 px. No browser in reach: not done, hand back the list below as "not verified", never as passed.

- on a tablet the room is used, or a narrow form well placed in it, not a stretched phone; no horizontal scroll at 320 px; long names wrap or truncate with the whole value available;
- in the very wide window the extra room does what the screen decided (a content width, columns,
  a pane beside the content): no line of text across the window, nothing stranded in a corner;
- scroll every pinned bar and sticky head to the end and back: opaque, flush, nothing visible
  beneath or beside it, no jump at the end, the focused field never hidden under it;
- every control reachable and operable with the keyboard alone, focus visible, Esc closes
  what is open; touch targets at least 44 px on a phone;
- every state of the screen rendered once: loading, empty, filtered to nothing, error, long
  content, a pending save, a refused save.

Before the screen or the change is handed over, someone who did not build it looks at the pictures
(the five widths, Light and Dark) with the skill `aurora-reviewing-screens`: a fresh agent that
gets them, the list of changed files and one sentence on what a person does here, not your reasons.
Once per change that alters a picture. No agent to start and nobody there: the hand-back says that
nobody else looked. Built from a template: it also lists its decisions ([templates.md](references/templates.md), step 4).

## Sources

- How Aurora looks and who decides what: `node_modules/@aurora/svelte/DESIGN.md`.
- The API charter, `node_modules/@aurora/svelte/CHARTER.md`: rule ids C-RTL-1 (direction),
  C-RESP-1 (container queries), C-FORM-1 (forms), C-MSG-1 and C-I18N-1 (words, locale),
  C-DENSITY-1 (control heights), C-MOTION-1 (durations), R-PINNED-1 (pinned regions).
- Target size: https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced
- Timing of messages: https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable
- Focus not obscured: https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum

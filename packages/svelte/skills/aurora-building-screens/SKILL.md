---
name: aurora-building-screens
description: >-
  Builds app screens with the Aurora design system (@aurora/svelte): starting a whole screen from a shipped template (`aurora-templates`), choosing parts with the shipped catalogue (`aurora-skills choose`) instead of hand-rolling them, page layout, pinned and sticky bars, forms with the field family, toasts by kind of message and lifetime, dialogs that hold typed input, lists and tables whose state lives in the URL, empty and no-results states, logical direction, and the check at phone and desktop widths before a screen is done. Use when building or changing a page, form, list, table, dialog, sheet, toast or layout in an app that depends on @aurora/svelte. A review of a finished screen is the skill aurora-reviewing-screens.
---

# Building screens with Aurora

Aurora is the app's design system. A screen is done when it is made of Aurora parts used the
way the library means them, and it holds at 320 px, at 1440 px and in a very wide window. This
skill gives the screen rules; the component APIs are in the package. Look them up, never guess
a prop.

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
4. **Import only through entries:** `@aurora/svelte/<family>`, never a deep path or a
   `.svelte` file. When no part does the job, "When the library falls short" comes before
   you build one from tokens and Aurora's utilities: a control of your own is either the
   app's alone, and you can say why, or it is a gap with its note and its comment.
5. **The root is set once:** `AuroraRoot` (or `provideAurora`) at the app root with
   `locale`, `timeZone`, `currency`, `messages` and, in SvelteKit, `router={sveltekitRouter}`
   from `@aurora/svelte/sveltekit`. Sheets, lists and Back handling read it. A literal
   locale or currency inside a screen is a bug. Density and form rhythm are set there
   too; the mode and a look axis (`data-aurora-edges`) stand on `<html>`, beside the
   brand. A screen sets none of them for the whole app; when one part of it may differ is in the
   skill `aurora-theming`.

## The screen rules

Each rule has a reference with the why, the parts and a worked example. Read the reference
for every rule your screen touches.

| Rule                   | In short                                                                                                                                                                                                                          | Reference                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Layout                 | one main column; container queries, not viewport breakpoints; logical start and end                                                                                                                                               | [layout.md](references/layout.md)                 |
| Pinned regions         | a sticky head or a pinned bar is opaque and flush with its scroller's edge; nothing readable under, over or beside it; it never moves at the scroll end                                                                           | [pinned-regions.md](references/pinned-regions.md) |
| Forms                  | every control labelled and wired by `Field.Root` or `FieldGroup`; errors on the field; the room between fields is the form rhythm; `FormFooter` says what is missing instead of a disabled submit; native `name` on every control | [forms.md](references/forms.md)                   |
| Toasts                 | the tone follows what happened; a toast the person must act on stays, feedback closes itself; input errors belong on the field, not in a toast                                                                                    | [toasts.md](references/toasts.md)                 |
| Dialogs                | a dialog that holds typed input switches its drag off (`ConfirmDialog` and `alert` never drag); `pending` while a request runs; `alert` for destructive confirms                                                                  | [dialogs.md](references/dialogs.md)               |
| Lists and tables       | search, filters, sort, page and view live in the URL through the list query; never write those parameters by hand                                                                                                                 | [lists.md](references/lists.md)                   |
| Empty states           | `headingLevel` always; `live` only when the person's own search or filter produced the state                                                                                                                                      | [lists.md](references/lists.md)                   |
| Behaviour with a range | a lifetime, delay or density takes the library's named values first; a custom number only with a reason in a comment                                                                                                              | [toasts.md](references/toasts.md)                 |

Four rules hold everywhere:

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

A missing variant, a wrong default or a library bug is fixed in Aurora, not patched around in
many places. Load the skill `aurora-reporting-gaps` before you write the workaround:

1. It decides first whether this is a gap at all. Most are a component used against its
   card, and a composition only this app needs is the app's own component.
2. A real gap gets the smallest workaround in ONE place: a named constant, helper or wrapper
   (`NO_DRAG_DISMISS`), never copies at every call site, under the comment that skill gives
   (`aurora-workaround: …`); `aurora-upgrading` greps for it on every bump. A stand-in a person
   operates works with the keyboard alone and has a label, and one that holds a value posts under
   a native `name`. What it cannot do yet stands in the gap and in your hand-back.
3. It keeps the app's context in the app, drafts the issue in general words, shows it to the
   person and says how it is filed. Nothing about the app is ever posted.

## If this skill misled you

One line in `.aurora/skill-notes.md`: the skill, the Aurora version, what it said or left
out, what was right. `aurora-upgrading` offers these notes to the person at the next bump.

## Check your work

Run these from the app's root on the files this task created or changed (`<files>`); each
must pass before the screen is done:

```sh
pnpm exec aurora-skills check-screen <files>
pnpm exec aurora-codemods --rule logical-direction --check <files>
```

A finding in a file the task did not touch is older than the task: list it in the hand-back
as found, and leave the fix to its own change, so one screen never drags a rewrite of the
whole app along. Run both on `src` once to see that list.

plus the app's own type check (its `check` script, `svelte-check` or `tsc`) and build. If
the app has no type check, say so in your hand-back: the screen's types are then unchecked.
(Without the bin link, the script is `scripts/check-screen.mjs` in this skill's folder.)
`check-screen` exits 1 on a finding marked `error` and lists `review` findings that need a
person's judgement: answer each one in the code (fix it, or leave a one-line comment that
says why it is right). [checks.md](references/checks.md) has the waiver's form, and how the app
adds a rule of its own when a mistake comes back.

Then look at the screen, in a browser, at **320, 390, 768, 1024 and 1440 px** and once in a
very wide window (3440 px), Light and Dark. Without a browser in reach, the screen is not
done: hand back the list below as "not verified", never as passed.

- no horizontal scroll at 320 px; long names wrap or truncate with the whole value available;
- in the very wide window the extra room does what the screen decided (a content width,
  columns, a pane beside the content): no line of text across the window, nothing stranded
  in a corner;
- scroll every pinned bar and sticky head to the end and back: opaque, flush, nothing visible
  beneath or beside it, no jump at the end, the focused field never hidden under it;
- every control reachable and operable with the keyboard alone, focus visible, Esc closes
  what is open; touch targets at least 44 px on a phone;
- every state of the screen rendered once: loading, empty, filtered to nothing, error, long
  content, a pending save, a refused save.

Before the screen or the change is handed over, someone who did not build it looks at the pictures
(390, 1440 and 3440 px, Light and Dark) with the skill `aurora-reviewing-screens`: a fresh agent that
gets them, the list of changed files and one sentence on what a person does here, not your reasons.
Once per change that alters a picture. No agent to start and nobody there: the hand-back says that
nobody else looked. Built from a template: it also lists its decisions ([templates.md](references/templates.md), step 4).

## Sources

- The API charter, `node_modules/@aurora/svelte/CHARTER.md`: rule ids C-RTL-1 (direction),
  C-RESP-1 (container queries), C-FORM-1 (forms), C-MSG-1 and C-I18N-1 (words, locale),
  C-DENSITY-1 (control heights), C-MOTION-1 (durations), R-PINNED-1 (pinned regions).
- Target size: https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced
- Timing of messages: https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable
- Focus not obscured: https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum

---
name: building-components
description: >-
  Writes and changes Aurora Svelte 5 components so they conform to the API charter (packages/svelte/CHARTER.md): rule ids, the kit:api checker and its shrink-only exception baseline, the public entry table and the exports maps written from it, where stories, specimens and tests go, and the definition of done for a component pull request. Use when adding a component or component family, changing a component's props, events, snippets, root element or exports, fixing a charter violation, reading kit:api output, touching kit-api.exceptions.json or scripts/aurora-entries.mjs, or when asked to "build a component", "add a prop", "make it charter-clean" or "is this component done".
---

# Building components

The contract is `packages/svelte/CHARTER.md`; this skill gives the order of work, how the checker
reports, and when a pull request is done. A look that is new or mostly new starts with its design:
`.claude/skills/taking-an-issue-to-release/references/designing-a-part.md`. A new component's code starts from the
charter's **Reference component** section: a whole component that keeps every `C-` rule, under test.

## One change, in this order

Every step, also for a single new prop: apps and agents learn a prop from its page, not from its
code. "Only this component" keeps you out of other components, not out of this list. A step
with nothing to do gets its reason in the pull request.

1. **Charter:** the rules the change touches, and the sibling that has the prop already.
2. **`<Name>.svelte`:** the component: `@component`, a JSDoc sentence per prop the charter does not
   define (C-DOC-1). A new part or type also goes into `index.ts` (C-EXPORT-1).
3. **`<name>.test.ts`** beside it; a `.test.svelte` is a harness.
4. **`<Name>.stories.svelte`, `<Name>.mdx`:** the Handbook page (`writing-handbook-pages`).
5. **`<Name>.showcase.svelte`:** the Atlas specimen (`building-atlas-specimens`).
6. **`## Changelog`** in the pull request's text (there is no changelog file), and
   `packages/svelte/upgrade-notes/<slug>.md` when `look-check` names the component.
7. **A new family** has three files a command writes, and CI is red without them: the exports maps
   (`node scripts/aurora-package.mjs`), its size budget (`node scripts/kit-entry-size.mjs --seed`), and
   the golden text of its specimen, also when it has no words of its own
   (`pnpm test:fast packages/svelte/src/lib/locales/golden-de.test.ts -u -t "words <entry id>$"`; read it). Its
   `kit.status` is `unverified`, and `kit-api.exceptions.json` never names it, `population` included.

A family is the folder `packages/svelte/src/lib/components/ui/<family>/`; name new files as its others
are (older families use lowercase). Every name is English (R-NAMES-2), also when the request says it
in another language: value, variant, token, attribute, slot, story, file, sample data. Read yours once
more; the guard knows only a few German words. The copyable example is `apps/docs/examples/<slug>.svelte`
(`writing-agent-ready-docs`). Browser specs that cross components (axe, geometry, keyboard plays, target size,
reduced motion, forced colours) live in `apps/docs/tests/kit/`; add one only for what a `play` cannot prove.

## The charter's vocabulary

- Every rule has a stable id. A `C-` rule (`C-VALUE-1`, `C-ROOT-1`, `C-DOC-1`, …) is checked
  by `kit:api` on every pull request; an `R-` rule (`R-KEYBOARD-1`, `R-THEME-1`, …) is checked
  in review. Cite the id in commit messages, review comments and waivers, never a paraphrase.
- The charter's last section lists what the checker cannot see (text written straight into
  markup, ids built from caller data, run-time durations, keyboard models, reduced motion).
  Review those by hand on every change.
- When a rule is unclear, follow the charter's Do example, not a library's own docs.

## The entry table and the exports maps

- `scripts/aurora-entries.mjs` is the one definition of the public entries. A family is any
  folder under `FAMILY_ROOT` with an `index.ts` whose name does not start with `_`; a folder
  starting with `_` is a shared internal and never an entry. An entry under another name goes
  into `NAMED_ENTRIES`. The ESLint entry rule, `kit:gen` and the checker read this table.
- The packages' `exports` and `publishConfig.exports` maps are **written** from it: after you
  add, rename or remove a family or a named entry, run `node scripts/aurora-package.mjs` and
  commit both `package.json` files (`--check` exits 1 on drift). Never write an export path by hand.
- Apps, stories and example files import through the alias the docs app installs the package
  under, `@aurora/svelte/<entry>` (`SVELTE_PKG` and `TOKENS_PKG` in the entry table), never the
  published name from `packages/svelte/package.json`, a deep path or a `.svelte` file.

## Reading `kit:api`

`pnpm -C apps/docs kit:api` parses every public component (no browser, a few seconds) and
compares it with the baseline `apps/docs/kit-api.exceptions.json`. Exit 0 prints one summary
line. Exit 1 prints one line per problem:

| Prefix     | Meaning and what you do                                                            |
| ---------- | ---------------------------------------------------------------------------------- |
| `NEW`      | a violation the baseline does not allow: fix the component                         |
| `NEW-COMP` | a component added after the baseline has a violation: fix it; it gets no exception |
| `FIXED`    | you fixed one: lower the count in the baseline, or delete the entry at 0           |
| `GROWN`    | (with `--base <ref>`) the baseline holds more than at the base: undo the raise     |
| `GONE`     | a component left the public set: delete it from `population`                       |
| `UNKNOWN`  | the baseline names a rule that does not exist                                      |
| `WAIVER`   | an inline waiver is not recorded in the baseline                                   |

`--all` prints every violation of every component, `--json` the full report (props,
bindables, rest, root facts, waivers). Both exit 0: use them to read, not to gate.

## The baseline only shrinks

- Never add an entry or raise a count: a new component meets the charter from its first commit.
- When you fix a violation, lower its count in the same commit; at 0, delete the entry
  ([worked example](references/examples.md)). The unit test fails on a count above today's,
  so a fix without the baseline edit is red.
- Never run `kit:api --write-baseline` in a pull request: it exists to bootstrap the file.
- A waiver (`<!-- kit-api-allow C-RESP-1: <reason> -->` on the line before) is only for a
  rule the charter marks waivable, names a reason, and is recorded in the baseline in the
  same pull request: it is a reviewed exception, not a way to get green.
- Renaming or moving a component that has exceptions: move its entries to the new key in the
  baseline and in `population`, and record `"renamed": { "<old key>": "<new key>" }`. Delete
  the `renamed` entry in a later change, once the base carries the new key.

## Definition of done

A component pull request is done when every line holds, however small the task sounded.

1. `kit:api` exits 0 and the baseline did not grow; the `R-` rules the change touches were
   checked by hand (keyboard model, variant, disabled, handlers, theme hooks, motion).
2. The Handbook page and the Atlas specimen are updated in the same pull request, the folder's
   line is gone from `tests/unit/kit-story-coverage.allowlist.txt` and
   `tests/unit/kit-showcase-coverage.allowlist.txt`, the example file type-checks, and
   `kit:gen` output agrees (`llm:check` exits 0).
3. Interactive components follow the WAI-ARIA Authoring Practices pattern for their role,
   list their keys on the page and prove them in a `Keyboard` story's `play` (R-KEYBOARD-1).
4. axe passes on the page's stories, and the accessible name, role and state are right in
   the browser: axe finds only part of what fails.
5. Every state renders in Light and Dark: default, hover, focus-visible, active, disabled,
   invalid, loading, empty, long content, overflow. A box centres its icon (R-CENTRE-1).
6. It works in every container from 320 to 1920 px wide, a page-level part to 3440 px, with no
   overflow at 320 px, through container queries, not viewport breakpoints (C-RESP-1); logical
   start and end, not left and right (C-RTL-1). Targets grow to 44 px under `pointer-coarse:`.
7. Reduced motion fades and nothing loops (R-MOTION-1); forced colours keep focus and
   state visible.
8. The status stays Beta until the maintainer signs the look (R-LIFECYCLE-1).
9. One release label (`aurora:patch` a fix, `aurora:minor` a feature or any break while 0.x), a
   **Changelog** line for app developers, and an `aurora-entry` for every component `look-check`
   names (`packages/svelte/upgrade-notes/README.md`): `same` when only the new prop shows it.

## Check your work

```sh
pnpm -C apps/docs kit:api                     # exit 0: the summary line, no problem lines
node scripts/aurora-package.mjs --check       # the exports maps match the entry table
pnpm test:fast packages/svelte/src/lib/components/ui/<family>   # while you work
pnpm test:fast                                # once at the end, new files under git: a picked few miss a guard
pnpm -C apps/docs docs:check                  # blocks and example files type-check
pnpm -C apps/docs llm:check
pnpm -C apps/docs kit:build && pnpm -C apps/docs handbook:check  # kit:test serves it; no `:has(…) > *`
pnpm -C apps/docs kit:test axe-stories target-size geometry-lint -g "<Title> · " --workers=2
pnpm -C apps/docs kit:test reduced-motion forced-colors --workers=2
pnpm check && pnpm lint && node scripts/ci/look-check.mjs   # the look rule reads commits
```

With a `Keyboard` story, also run `pnpm -C apps/docs kit:test keyboard-plays -g "<docs-id-prefix>--" --workers=2`.
`<Title>` is the story title (`Components/Actions/Button`), `<docs-id-prefix>` its id form
(`components-actions-button`). Green is every command exiting 0; a filter that matches
nothing fails with "No tests found", and `-g` is a regular expression (escape `( ) . +`).
Then open the Handbook page and the Atlas specimen at 390 and 1440 px, a page-level part also
at 3440 px, Light and Dark, and use the component with the keyboard only. A changed look then gets
its critique: `.claude/skills/taking-an-issue-to-release/references/design-critique.md`.

## Sources

- WAI-ARIA Authoring Practices, patterns and keyboard interaction per role:
  https://www.w3.org/WAI/ARIA/apg/patterns/
- Automated checks find only part of the WCAG failures (manual testing stays required): https://www.w3.org/WAI/test-evaluate/tools/selecting/
- Targets of 44 by 44 CSS px: https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced
- Container queries answer to an ancestor's size: https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries
- Logical properties for direction-independent layout:
  https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_logical_properties_and_values
- `prefers-reduced-motion` and `forced-colors`: https://developer.mozilla.org/en-US/docs/Web/CSS/@media

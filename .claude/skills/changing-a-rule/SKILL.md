---
name: changing-a-rule
description: >-
  Adds or changes a library-wide rule of Aurora (a charter rule, a screen rule apps must follow, a naming, layout, motion or behaviour convention) with all five of its parts: the rule text with a stable id, the check that enforces it, the Handbook line, the codemod when apps must follow, and the migration note, plus the skills that state it. Use when asked to make something a rule or convention of the whole library, when a review finding recurs across components, when a decision should reach every app, when a release changes what apps must do on an upgrade (the shipped skills in packages/svelte/skills), or when adding a rule to packages/svelte/CHARTER.md. For one component's props use building-components; for labels and releases use release.
---

# Changing a rule

A rule that lives only in prose is a wish. In Aurora a rule is real when it has five parts,
and agents (in this repository and in every app) find it through the skills. Build all five,
or say in the pull request which part is left and why.

Never mend violations in the rule's own pull request: first the rule with its check and the
number of places that break it today, then the repairs, if there are any. A prop, a default or a
`data-*` mark the check needs is a component change of its own ("Order and pull requests").

## The five parts

| Part              | Where                                                                                                                                                                                                                                                                                                                                                               | Done when                                                                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Text           | `packages/svelte/CHARTER.md`: a `C-` rule (`kit-api.ts` checks it) or an `R-` rule (review checks it, or a guard or browser spec the text names), under its section, with a stable id, a Do and a Don't                                                                                                                                                             | the id is new and unique; the text says what to write, not only what to avoid                                                                                                                                 |
| 2. Check          | `C-` rules: `apps/docs/scripts/kit-api.ts` (with its test `tests/unit/kit-api-rules.test.ts`); source-wide rules: a unit guard in `tests/unit/` that scans the sources (model: `tests/unit/kit-no-dir-pseudo.test.ts`, whose failure message says what to write instead); lint-shaped rules: `eslint.config.js`; what only the screen shows: a browser spec (below) | the check fails on a planted violation and passes on the fixed code; existing violations are counted (the kit:api baseline, a guard's PENDING list, a spec's `.allowlist.json`) and that count only goes down |
| 3. Handbook       | the page or block that teaches the area (`writing-handbook-pages`), and the generated agent docs if the rule changes an API (`writing-agent-ready-docs`)                                                                                                                                                                                                            | a person reading the component's page learns the rule without opening the charter                                                                                                                             |
| 4. Codemod        | only when apps must change their code: `packages/svelte/codemods/rules/<name>.mjs` with fixtures under `packages/svelte/codemods/fixtures/<id>/` (AGENTS.md "Codemods, fit specs and size budgets")                                                                                                                                                                 | `tests/unit/svelte-codemods.test.ts` passes, idempotence included; what it cannot rewrite is a `manual` note                                                                                                  |
| 5. Migration note | the pull request's `## Changelog`, with `Visible in apps:` and `Codemods:` as the template's plain lines                                                                                                                                                                                                                                                            | the release notes will tell an app what to do; `scripts/release.mjs` quotes that section                                                                                                                      |

## Start with the check

"This must not happen again" is kept by the check, not by the text, so find the check before you
write the rule.

The report names the case somebody saw; the rule is about the shape. So do not wait to learn
which component it was: say the shape in a line ("an icon alone in a box of a fixed size"), search
the sources for every part that has it, and let the check cover all of them. The check finds the
faulty ones; you need not know them to write it. Where you cannot run it, write it all the same
and name the run as open in the pull request: a finished check that waits for its first run is
worth more than a report that nothing could be decided.

Ask where a machine meets the break first:

1. **In a type or a default.** A shape that cannot be written wrong needs no rule: a prop that
   takes the icon and centres it beats a sentence about centring.
2. **In the source** (a class, a prop name, an import): `kit-api.ts`, a unit guard or ESLint.
3. **Only on the screen** (an offset, a height, a colour, an overlap): a browser spec in
   `apps/docs/tests/kit/` that measures the rendered stories, never a guess from class names. Models:
   `apps/docs/tests/kit/target-size.spec.ts` walks every All variants story, with a list of known
   cases that only shrinks; `apps/docs/tests/kit/pinned-regions.spec.ts` measures named stories. Mark
   what to measure with a `data-*` attribute the component sets, and state the tolerance in px.
4. **Only in a person's eye** (is it calm, does it convince; what a ruler can tell belongs to 3): an `R-` rule, and the moment somebody
   looks at it, named in the critique
   (`.claude/skills/taking-an-issue-to-release/references/design-critique.md`).

With 4 the wish is not kept, only made more likely: say so to whoever asked, before you build.

## The skills that carry it

- **For apps:** a screen rule goes into `packages/svelte/skills/aurora-building-screens/`
  (the rules table and its reference); a change that apps must react to on a bump gets an
  upgrade note `packages/svelte/upgrade-notes/<slug>.md` (never a version heading; the pack
  places it under its release), with what to grep for and what to decide per site. When
  `check-screen` can see the break, add its rule file under
  `packages/svelte/skills/aurora-building-screens/scripts/rules/`, with bad and good examples:
  `tests/unit/aurora-screen-rules.test.ts` proves every rule on its own examples.
- **For Aurora:** the skill under `.claude/skills/` that states the convention
  (`building-components` for component rules), in the same pull request.

## Order and pull requests

1. **The charter change is its own pull request** (AGENTS.md: `CHARTER.md` and
   `apps/docs/scripts/kit-api.ts` change apart from component changes). It carries parts 1
   and 2, with existing violations counted, not fixed: the check is green on the day it lands.
2. **Fixing the existing violations** follows, family by family; each lowers the count.
3. **The codemod and the migration note** ship with the pull request that changes what apps
   see; a rule apps must follow before the components do still gets its codemod first.
4. A rule decided while the code is being built elsewhere: write the rule and the skills
   against the decision, and mark the part that waits ("Library status" in the reference),
   so nobody waits for the code to start following it.

## Rules about rules

- **A range gets presets plus a custom value.** A behaviour with a sensible range (a
  lifetime, a delay, a density, a threshold) is a few named values with good defaults and an
  accepted custom value, settable once per app and per use; the library default stays what
  it was unless the maintainer decides.
- **Word it in the library's own terms.** No app names, people, dates of decisions or quotes:
  the repository is public, and the rule must stand without its history.
- **A check fails the same on a laptop as in CI**, and its message holds the command that puts it
  right (model: `tests/unit/kit-entry-budgets.test.ts`). It finds the commit it compares with
  (`citationsBase` in `apps/docs/scripts/kit-citations.ts`) and fresh generated data (`ensureKitGen`
  in `tests/unit/helpers/ensure-kit-gen.ts`) by itself. One that needs a variable to bite, or writes
  the missing file and passes, is green for the person who caused the fault and red for the next.
- **One source.** The charter holds the rule; skills, AGENTS.md and pages point to its id and
  add only the consequence for their reader.

## Check your work

```sh
pnpm test:fast tests/unit/kit-api-rules.test.ts tests/unit/kit-api-charter.test.ts
pnpm test:fast tests/unit/svelte-codemods.test.ts tests/unit/aurora-skills.test.ts tests/unit/aurora-screen-rules.test.ts scripts/skills.test.ts
pnpm -C apps/docs kit:api
pnpm kit:build && pnpm kit:test <name>.spec.ts --workers=2   # a browser spec
pnpm test:fast && pnpm lint && pnpm check
```

Green is every command exiting 0, the new check failing on a planted violation (try it once
by hand), and the pull request body naming each of the five parts with its file.

## Sources

- `packages/svelte/CHARTER.md`, "How to read it" and "Contributing: the checker".
- AGENTS.md, "Codemods, fit specs and size budgets" and "Append files".
- `.claude/skills/README.md`: a pull request that changes a convention updates its skill.

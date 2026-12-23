# Upgrading the Storybook major

A major upgrade gets its own pull request, from a stable release (`npm view storybook
dist-tags.latest`), never a `next` or beta tag. Read the target's section of Storybook's
migration guide first; the steps below are what this repository adds to it.

## Before the upgrade

1. The runtime meets the new major's minimums (for 11: Node 22.12 or later, TypeScript 5.9 or
   6, not 7.0, which has no API docgen can use, and `typescript` as a peer of the Svelte
   renderers). Upgrade TypeScript first and run `pnpm check`.
2. No legacy Svelte CSF is left: the first command of "Check your work" in
   [writing-handbook-pages](../../writing-handbook-pages/SKILL.md) exits 0. Its pattern also
   catches the `id`, `autodocs` and `source` props on `<Story>`, which 11 removes too. The
   automigration only lists such stories and changes none of them, so migrate them before
   the upgrade.

3. No story file's `<script>` needs a preprocessor (a TypeScript `enum`, for example): 11
   indexes story files without preprocessors.
4. Record the baseline on the current version with the method in the skill: the Handbook
   budgets, the props tables of a few components with long prop lists, and the build time.

## The upgrade

1. Run Storybook's upgrade command at the exact target version, for example
   `pnpm dlx storybook@<version> upgrade`. For 10 → 11 it runs the `addon-svelte-csf-to-core`
   automigration: Svelte CSF moves from `@storybook/addon-svelte-csf` into the Svelte
   framework packages, so the import of `defineMeta` changes and the addon leaves every
   `package.json` and the `addons` list.
2. The automigration rewrites only story files and the Storybook config directory. In the
   same pull request, change by hand every other file that names
   `@storybook/addon-svelte-csf` (`git grep -l 'addon-svelte-csf' -- ':!*.stories.svelte'`):
   the page template `apps/docs/src/lib/kit/templates/ComponentPage.template.md`, the import
   rule in `writing-handbook-pages` and its `references/examples.md`, string fixtures in unit
   tests, and the Sources of both skills.
3. Docgen: 11 generates Svelte docs on the server and deprecates the builder's `docgen`
   option (removed in 12). Server docgen moves Aurora's props tables: `Snippet` props go to
   the slots category and callback props to the events category, both without a control,
   and props inherited from a whole attribute interface (`HTMLButtonAttributes`) are no
   longer listed. Compare the props tables against the baseline for exactly these: the props
   block, `kit.json` and Storybook's controls must still agree on every public prop.
4. Re-run the budgets, the readiness gate and the composed build. A budget the upgrade moves
   past its room gets a new baseline in `apps/docs/site-budgets.json` at CI's measure, with the
   reason in the pull request.
5. Compare the two kit mechanics again: they switch stories over Storybook's channel, which a
   major may change. The header of `apps/docs/tests/kit/_helpers/ab-ledger.ts` has the commands.
6. Re-check the component manifest for Svelte: if the new major generates it, the decision
   not to ship a Storybook MCP docs toolset is reopened (see `writing-agent-ready-docs`).

## Done when

```sh
pnpm check
pnpm -C apps/docs docs:check
pnpm -C apps/docs llm:check
pnpm -C apps/docs site:atlas
```

all exit 0, the before and after numbers are in the pull request, and a Handbook page renders
at 390 and 1440 px in Light and Dark with no console error.

## Sources

- Storybook migration guide, "From version 10.x to 11.0.0" (required versions, Svelte CSF
  built into the frameworks, other files that import the addon changed by hand, legacy syntax
  removed and only listed by the automigration, indexing without preprocessors, builder
  docgen deprecated): https://github.com/storybookjs/storybook/blob/next/MIGRATION.md
- Upgrading Storybook: https://storybook.js.org/docs/releases/upgrading

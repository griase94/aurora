# The component page contract

Every component page in this handbook is the same chapters in the same order:
the `<KitHeader />` block, then `01 Overview` through `11 Tokens`, then
`<KitMaintainer />`. Copy the two blocks below, replace `Button`, delete
nothing.

**Two builds.** The public Handbook (`KIT_PUBLIC=1`, `pnpm site:atlas`) is what
the world reads: chapters 01 to 11 and nothing of the maintainer's view.
`<KitMaintainer />` (usage in the app, dated rulings, guards, recent commits,
and any notes you write between its tags) renders only in the internal build
(`pnpm kit:dev`, `pnpm kit:build`, the kit tests), closed under "For
maintainers".

**Why this file is `.md` and not `.mdx`:** `apps/docs/.storybook/main.ts` globs
`src/lib/**/*.mdx`, so a template written as MDX would be built as a real page
and its placeholder imports would fail the build. The template is therefore a
document ABOUT the page, not a page.

**Language.** Everything the Handbuch says in its own voice is English: MDX
prose and headings, story `name=` values, every field of the `kit` literal,
`DoDont` texts, captions and comments. German stays only where the page shows
product copy — the labels a component renders, fixture data, UI strings quoted
from the app (in „…“ or backticks) — and in the product nouns that name an app
concept (Auslage, Beitrag, Spende, Einnahme, Ausgabe, Sphäre, Buchungsjahr,
Festschreibung, Beleg, Verein, Mitglied). The themes are Light and Dark on this
site; the app calls them „Tag“ and „Nacht“.

---

## The page's example and its Markdown twin

Every component page prints `<KitExample />` right after the Overview canvas, and
`<KitHeader />` ends in a "Markdown for agents" row (copy, open `c/<slug>.md`). Neither takes data
from the MDX:

- The example is the file `apps/docs/examples/<slug>.svelte`, where `<slug>` is the kebab of
  the component's name (`QueryRow` is `query-row`). Write it the way a consumer would: the package
  entries (`@aurora/svelte/<entry>`), German product copy, no `$lib`, no `$kit`, no relative
  path, no story helpers. `pnpm examples:check` type-checks it, `pnpm kit:gen` prints it into
  `c/<slug>.md` and kit.json, and `pnpm llm:check` fails a core component without one.
- A page whose title does not kebab to its component's slug sets `parameters.kit.slug`
  (`Components/…/Facet bodies` is FacetBody's page: `slug: "facet-body"`).
- A prop is described by one JSDoc sentence in the component's source; an exploration knob
  for side-by-side looks carries `@studio` there and never reaches the public index.

---

## Data chapters are React doc blocks, specimens are stories

Storybook's docs page is React (`@storybook/addon-docs` depends on
`@mdx-js/react` and `@storybook/react-dom-shim`). Two kinds of chapter follow
from that:

- **Data chapters** (Header, Canon, Keymap, Known gaps, Tokens, Usage,
  Provenance, and the one props table) are pure data over `parameters.kit` and
  the generated datasets. They are **React doc blocks** in
  `apps/docs/.storybook/blocks/`, imported in the MDX from
  `$kit-blocks` as `<KitHeader />`, `<KitCanon />`, `<KitKeymap />`,
  `<KitKnownGaps />`, `<KitTokens />`, `<KitMaintainer />` (Usage and
  Provenance, internal build only),
  `<KitProps of={Stories.Playground} />` and `<KitControls of={Stories.Playground} />`.
  They take no data from you: each reads the page it sits on with Storybook's
  `useOf("meta")` and `parameters.kit`. No story exists for them.
- **Specimens** (the Stage / overview, Anatomy, Do/Don't, variants, states,
  sizes, any demo) render Svelte, and a Svelte component placed directly in MDX
  is called as `fn(props)` where Svelte 5's signature is `fn($$anchor, $$props)`,
  so **the whole docs page dies** (measured 2026-09-15, `TypeError: Cannot read
properties of undefined (reading 'label')`). They stay **stories**, and the MDX
  embeds one with `<Canvas of={Stories.Overview} sourceState="none" withToolbar={false} />`.

Three Svelte parts still render data and stay stories, deliberately, until a port is worth
its cost: `ContrastTable` (the generated contrast rows of Foundations/Color: its rows are
swatches of live tokens, so it is a specimen of them), `StatusBoard` (the Workshop's one
board over `kit-status`, a page of its own, not a chapter of a component) and `PartTree`
(a diagram of one overlay's parts, authored per component). A new data chapter is a block,
never one more of these. `tests/unit/kit-doc-blocks.test.ts` holds the count of hidden
non-specimen stories at its ceiling.

The props chapter shows **one** table: `<KitProps />` splits the docgen rows into Aurora's
own props (first, no category row), the other args the stories pass (a closed fold) and
`parameters.kit.aliases` (deprecated names that still render, a closed fold). A deprecated
alias is data in `kit.aliases`, not a story.

A specimen story needs `{#snippet template(args, context)}`: `context.parameters.kit`
carries the page contract, nothing is passed by hand. `tags: ["!dev"]` keeps a
specimen that only the page shows out of the sidebar but in `index.json`, so
`iframe.html?id=...` still reaches it and the axe spec still sees it. Do not write
`!autodocs`: it is not a global tag, so it does nothing.

A story or MDX file reaches the docs app through aliases, never through
`../../../../..`: `$kit/handbuch/Stage.svelte`, `$kit/kit-parameters`
(`apps/docs/vite.config.ts`, `svelte.config.js` and `scripts/ci-select/graph.ts`
carry the same two aliases; they start with `$`, like `$lib`, so no published `@aurora/`
package can ever claim them) and `$kit-blocks` for the React blocks.

### `parameters.kit` sits on the META, not on a story

`kit` is passed once, in `defineMeta({ parameters: { kit } })`, so every story
of the component inherits it — the specimens and every block alike. That is
what makes a `knownIssues` entry reach every story of that component — which is
why an `axeRule` needs an `axeScope`: it excuses the rule only for the nodes
inside `axeScope.target`, on the stories and themes the scope names. The flip side is
for anyone writing a spec or a report over the index: the same `kit` object
arrives once per story, so **group by title** (one component page) before you
count, list or assert on gaps — grouped by story id, one gap reads as a dozen.

---

## 1. `<Name>.stories.svelte`

```svelte
<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Button, buttonVariants } from "@aurora/svelte/button";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	// Everything the page states about itself. Read from source, never typed
	// from memory — `tests/unit/kit-parameters-staleness.test.ts` resolves the
	// tokens, the anatomy selectors and the `provenBy` names against the
	// component's own files and goes red when one drifts.
	const kit: KitParameters = {
		status: "unverified", // every new component starts here (R-LIFECYCLE-1)
		purpose: "Trigger an action — the one button of the app.",
		lineage: "kit-modified",
		source: "packages/svelte/src/lib/components/ui/button/button.svelte",
		anatomy: [{ n: 1, label: "Label", selector: '[data-slot="button"]' }],
		keymap: [{ keys: "Enter", effect: "Triggers the action", provenBy: "Keyboard" }],
		canon: [{ size: "row", classes: "h-11 md:h-10", guard: "control-height-canon.test.ts" }],
		tokens: ["--primary", "--primary-text"],
		related: ["Components/InlineConfirm"],
		guards: ["tests/unit/control-height-canon.test.ts"],
		knownIssues: [],
		history: [{ date: "2026-09-14", pr: "app#313", ruling: "…", ref: "aurora.css:85" }],
	};

	const { Story } = defineMeta({
		// ASCII title: Components/<Family>/<Name>, the family the Atlas files
		// the component under (apps/docs/src/lib/kit/taxonomy.ts). The title
		// becomes the id: `components-actions-button--docs`; a rename adds a
		// row to .storybook/legacy-ids.ts so old links still land.
		title: "Components/Actions/Button",
		component: Button,
		// NOT "autodocs". A hand-written attached MDX page plus the autodocs tag is
		// an INDEX-TIME error — "You created a component docs page for '…', but also
		// tagged the CSF file with 'autodocs'" — so it fails the whole `kit:build`,
		// not just this page. The MDX beside this file IS the docs page;
		// `docs.defaultName: "Docs"` names it. Only the status tag belongs here.
		tags: ["status:unverified"],
		// On the META, so every story inherits it — see "parameters.kit sits on
		// the META" above.
		parameters: { kit },
		argTypes: {
			// Every restriction cites the source line that imposes it. No invented
			// rules.
			variant: { control: "select", options: Object.keys(buttonVariants.variants.variant) },
		},
		args: { variant: "default" },
	});
</script>

<!-- The specimen stories: these are the page's real content and they stay in
		 the sidebar. Names and export names are English (the id is
		 `components-button--states`); the button TEXT is product copy and stays
		 German. -->
<Story name="Playground" exportName="Playground">
	{#snippet template(args)}<Button {...args}>Speichern</Button>{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	// One assertion per keymap row. This is what "Proven by" points at.
	await userEvent.tab();
	await userEvent.keyboard("{Enter}");
}}>
	{#snippet template()}<Button>Speichern</Button>{/snippet}
</Story>

<!-- The specimen stories only. The data chapters (Header, Canon, Keymap, Known
		 gaps, Tokens, Usage, Provenance) are React doc blocks in the MDX; they have
		 no story. `!dev` keeps a specimen out of the sidebar when only the page
		 shows it. -->
<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<Button>Speichern</Button>{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<Button>Speichern</Button>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<!-- …and the same one-liner shape for AllVariants (VariantMatrix), States
		 (StatesRow), Sizes and DoDont. -->
```

### Gotchas that cost a lane an hour each

- **`component` is set in `defineMeta`, so a STATIC `<Story>` child becomes
  that component's `children` snippet.** Eight buttons written as siblings
  rendered as one 964 px button. A composition MUST use `{#snippet template()}`.
- **`parameters.options.storySort` must be written inline in `preview.ts`.**
  A named constant is a build error, not a warning.
- Money always through `formatMoney` — integer cents, `1.234,56 €`, U+2212
  minus on Ausgaben, `tabular-nums`.
- Never import fixtures, seed data or `$lib/server`. ESLint blocks it
  (`eslint.config.js`, the third `no-restricted-imports` block) because the
  site is published and a fixture is member data.
- **Button sizes in specimens follow the app:** a head or list-head primary
  (`PRIMARY_COMPACT`, `{#snippet primary()}`) is `size="md"`; a page's one CTA
  is `size="cta"`, a flat 44 px at every width since app#421.
- **Indent `.svelte` with TABS.** Prettier has no Svelte parser in this repo, so
  it silently skips every component and nothing enforces a style (app#309). The house style is tabs in `.svelte` and two spaces in `.ts`. Prettier
  DOES format `.mdx`, so `pnpm lint` checks your page.
- **Markdown tables need `remark-gfm`, which is wired up in `main.ts`.** Without
  it a pipe table renders as a paragraph of `|`. If a table ever comes out as
  pipe soup, that plugin is what broke, not your syntax.

### The two rules for `anatomy[].selector`

Both are enforced by `tests/unit/kit-parameters-staleness.test.ts`, and both
exist because the obvious version of the guard was wrong.

1. **Any attribute selector is allowed** — `[data-slot="…"]` or
   `[data-testid="…"]`. The guard asserts the attribute AND its value occur in
   the component's source. Of 47 primitives, 29 emit a `data-slot`, 14 only a
   `data-testid`, and four emit neither (counted when the guard was written).
   For those four the page SAYS so and names the class constant that owns the
   anatomy (`PILL_HULL`, `field-class`). That is a Status board finding, never
   a reason to add an attribute to a shipped component for the site's benefit.
2. **The guard resolves ONE hop** through what the component imports from
   `$lib/components/ui`. Ten primitives are wrappers — CloseButton over Button,
   LockChip over StatusPill, Pagination over Button — and their rendered DOM
   carries the BASE's slot while their own file does not. A guard reading only
   the component's own file would call all ten stale. A Patterns page has no
   component folder: there the page's own markup is the composition, and the
   hop runs over every component that markup imports.

**Never derive the expected slot from the folder name.** `multiselect-chip`
correctly emits `data-slot="filter-chip"`, and `money/` exports `formatMoney`.
The same trap bites the coverage guard and `kit-gen`: a folder's page stem comes
from what the folder EXPORTS, not from what it is called.

---

## 2. `<Name>.mdx`

````mdx
import { Meta, Canvas } from "@storybook/addon-docs/blocks";
import {
  KitHeader,
  KitCanon,
  KitKeymap,
  KitKnownGaps,
  KitTokens,
  KitProps,
  KitControls,
  KitExample,
  KitMaintainer,
} from "$kit-blocks";
import * as Stories from "./Button.stories.svelte";

<Meta of={Stories} />

<KitHeader />

## 01 Overview

Trigger an action. The app's only button: every surface that does something
is a variant of this one.

| You want to …                           | Use                                   |
| --------------------------------------- | ------------------------------------- |
| commit the one action of a form         | `size="cta"`                          |
| act from a list head or a bulk bar      | `size="md"`                           |
| confirm something that cannot be undone | `variant="danger"` in a ConfirmDialog |

<Canvas of={Stories.Overview} sourceState="none" withToolbar={false} />

<KitExample />

### Rules

- Give a form, dialog or sheet exactly one `size="cta"` button.
- Keep a commit that waits on a selection focusable: `data-gate`, never `disabled`.
- Start the label with the verb: „Beitrag buchen“, not „Buchung“.
- …at most seven lines, each an imperative a reviewer can check.

```svelte
<Button size="cta" type="submit" loading={saving}>Speichern</Button>
```

## 02 Anatomy

<Canvas of={Stories.Anatomy} sourceState="none" withToolbar={false} />

## 03 When to use

**Yes**

- When a click does something: book, save, send, delete.

**No**

- For plain navigation inside running text.

**Instead**

- Several equal options side by side → SegmentedControl.
- A filter that changes the URL → FilterChips.

**Ask first**

- Can the click be undone? Then act at once and offer the way back.

**Also called**

- CTA, action, submit

<Canvas of={Stories.DoDont} sourceState="none" withToolbar={false} />

## 04 Variants

<Canvas of={Stories.AllVariants} sourceState="none" withToolbar={false} />

## 05 States

<Canvas of={Stories.States} sourceState="none" withToolbar={false} />

## 06 Sizes & canon

<Canvas of={Stories.Sizes} sourceState="none" withToolbar={false} />
<KitCanon />

## 07 Accessibility

<KitKeymap />
<KitKnownGaps />

## 08 Content & voice

## 09 Playground

<Canvas of={Stories.Playground} />
<KitControls of={Stories.Playground} />

## 10 API

<KitProps of={Stories.Playground} />

## 11 Tokens

<KitTokens />

<KitMaintainer>

Optional maintainer notes: which guard bites and why, why a caller count is
keyed the way it is. Internal build only.

</KitMaintainer>
````

### What each block is for

- **01 Overview** opens with ONE purpose sentence and a decision table
  ("You want to … | Use"), then the Stage. No history, no file paths.
- **Rules** (a `### Rules` heading inside 01): at most seven imperative bullets
  and ONE canonical snippet, the line a builder should copy. A rule a test
  holds says so in `<KitMaintainer>`, not here.
- **03 When to use** feeds Start/Choose a component and the agents' index, so
  keep its shape: five bold leads with bullets only. The first **Yes** bullet is
  the component's core task; **No** says what it is not for; each **Instead**
  bullet is `a situation → ComponentName`; each **Ask first** bullet is a
  question ending in `?` and what its answer decides; **Also called** lists
  search words, separated by commas. Leave out a lead with nothing to say.
  Prose and tables go under a `###` heading after the leads. `pnpm kit:gen`
  reads the chapter; `tests/unit/kit-catalog.test.ts` checks it.
- **`file:line`, PR numbers and dates appear only inside `<KitMaintainer>`** (or
  `parameters.kit.history`), which the public build hides;
  `tests/unit/kit-public-voice.test.ts` holds chapters 01 to 11 to that. People,
  quotes and a decision's code appear nowhere: the source is public. Write what
  was decided and why.
  Everywhere else, name a symbol (`buttonVariants.size.cta`,
  `FieldGroup`'s `describedBy`) instead of a line: symbols survive edits,
  line numbers rot. `apps/docs/scripts/kit-citations.ts` checks that every PascalCase
  component a page names resolves to a file under `src/lib`.
- **State frames.** A list pattern or list component marks each state frame
  in its States story with `data-state-frame="loading" | "empty" | "error" |
"no-results"`; `tests/unit/kit-story-coverage.test.ts` requires all four.

Chapters 03 and 08 are the only hand-written prose on the page. Everything else
is read from `parameters.kit`, from docgen, or from `pnpm kit:gen` output — so
a number on this site is either measured or visibly missing. Chapter 08 quotes
the component's German strings in „…“ and explains them in English.

Composites replace chapter 04 with **`## 04 Behaviour`**: the frozen contract
as a when/then table with an evidence column (`file:line`, brief §).

A link to another page uses its docs id: the title lowercased, spaces and
punctuation turned into `-`, then `--docs` — e.g.
`?path=/docs/workshop-contributing--docs`.

---

## 3. Before you call a page done

- `pnpm kit:build` green.
- The page opens in Light and in Dark with no console error.
- axe 0 violations **with color-contrast on**, or the violation recorded in
  `parameters.kit.knownIssues` with a date — never silenced.
- `pnpm typecheck`, `pnpm lint`, `bash scripts/check-comment-language.sh` green.
- The folder's line removed from your own section of
  `tests/unit/kit-story-coverage.allowlist.txt`.

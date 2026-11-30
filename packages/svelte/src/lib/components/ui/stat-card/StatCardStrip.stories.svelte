<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import StatCardStrip from "./StatCardStrip.svelte";
	import StatCard from "./StatCard.svelte";
	import { formatMoney } from "../money/money.svelte";
	import { YEAR } from "$kit/fixtures/verein.js";

	// The import line the page header block copies (`kit.importLine`).
	const IMPORT_LINE = 'import { StatCardStrip } from "@aurora/svelte/stat-card";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "gap",
		purpose:
			"The container that gives a row of StatCards its discipline: two columns on a phone, an equal-width row from md, the rail from 2240.",
		source: "packages/svelte/src/lib/components/ui/stat-card/StatCardStrip.svelte",
		lineage: "kit-original",
		anatomy: [
			{ n: 1, label: "The strip — carries data-density and data-orientation", selector: '[data-slot="stat-card-strip"]' },
			{ n: 2, label: "The meter — the same figures as a proportion, 4 px above the cells", selector: '[data-testid="kpi-strip-compact"] > div:first-child' },
			{ n: 3, label: "The summary — 44 px, the first thing a phone reads", selector: '[data-testid="kpi-strip-summary"]' },
			{ n: 4, label: "The cells — one card with hairlines instead of N cards with gaps", selector: '[data-testid="kpi-strip-cells"]' },
		],
		keymap: [
			{
				keys: "Enter / Space",
				effect: "Folds the cells open and shut; folded, they are invisible, so they are out of the tab ring too.",
				provenBy: "States",
			},
		],
		canon: [
			{ size: "summary", classes: "h-11 — 44 px", guard: "44 px hit area — no test pins it (see Known gaps)" },
			{ size: "cell (compact, < md)", classes: "56 px budget, label 11 px mixed case", guard: "stat-card-strip-compact.test.ts — every override is max-md:" },
		],
		tokens: ["--card", "--hairline", "--ink-700", "--ink-500", "--ring"],
		related: ["StatCard", "ListHead", "PageShell"],
		guards: [
			"tests/unit/stat-card-strip-grammar.test.ts",
			"packages/svelte/src/lib/components/ui/stat-card/stat-card-strip-compact.test.ts",
		],
		history: [
			{
				date: "2026-09-09",
				ruling:
					"Density is a breakpoint switch inside ONE DOM, not two strips behind media queries — otherwise every figure stands in the document twice.",
				ref: "packages/svelte/src/lib/components/ui/stat-card/StatCardStrip.svelte:15-27",
			},
			{
				date: "2026-09-09",
				ruling:
					"Folded means invisible — the cells are links, and a 0fr fold alone does not take them out of the tab ring.",
				ref: "packages/svelte/src/lib/components/ui/stat-card/StatCardStrip.svelte:193-211",
			},
			{
				date: "2026-09-10",
				ruling: "An odd last tile takes the whole row — the rule is the geometry, not a count the caller passes.",
				ref: "packages/svelte/src/lib/components/ui/stat-card/StatCardStrip.svelte:90-108",
			},
		],
		knownIssues: [
			{
				date: "2026-09-29",
				what: "The summary row's 44 px (h-11) is pinned by no test: control-height-canon.test.ts does not read StatCardStrip, and stat-card-strip-compact.test.ts checks the fold, not the height.",
				where: "packages/svelte/src/lib/components/ui/stat-card/StatCardStrip.svelte",
			},
			{
				date: "2026-09-29",
				what: "The Enter / Space row has no play() behind it. The summary button is md:hidden, so at the preview's desktop width there is nothing to focus; the toggle is proven by a click in stat-card-strip-compact.test.ts, not by keys.",
				where: "packages/svelte/src/lib/components/ui/stat-card/stat-card-strip-compact.test.ts:56",
			},
			{
				date: "2026-10-29",
				what: "Four cards wrap 3 + 1 from md while the strip is narrower than about 676 px (four 160 px cards and three gaps): an orphan card on a tablet or in a narrow column, as a 768 frame shows. The fix is a container rule: four columns when four fit, else 2 × 2.",
				where: "packages/svelte/src/lib/components/ui/stat-card/StatCardStrip.svelte:112",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/StatCardStrip",
		component: StatCardStrip,
		tags: ["status:gap"],
		parameters: {
			kit,
		},
		argTypes: {
			orientation: { control: "inline-radio", options: ["horizontal", "rail"] },
			density: { control: "inline-radio", options: ["card", "compact"] },
			collapsible: { control: "boolean" },
			label: { control: "text" },
			children: { control: false },
			meter: { control: false },
			summary: { control: false },
		},
		args: { orientation: "horizontal", density: "card", collapsible: false, label: "Beitrags-Kennzahlen" },
	});
</script>

<!-- One Verein, consistent figures: 20 members, 2 exempt, so 18 owe 69 €
     each. Soll 1.242 € = 1.035 € eingegangen (15) + 207 € offen (3); the
     138 € the exemption waives sit outside the Soll. -->
{#snippet four()}
	<StatCard label="Soll" value={formatMoney(124_200)} format="money" sub={`Buchungsjahr ${YEAR}`} />
	<StatCard label="Eingegangen" value={formatMoney(103_500)} format="money" sub="15 von 18" />
	<StatCard label="Offen" value={formatMoney(20_700)} format="money" sub="3 Mitglieder" />
	<StatCard label="Befreit" value={formatMoney(13_800)} format="money" sub="2 Mitglieder, nicht im Soll" />
{/snippet}

<!-- Three tiles: the last one sits at an odd position AND is last, so it takes
     the whole row rather than leaving half a row empty (StatCardStrip.svelte:90-108). -->
{#snippet three()}
	<StatCard label="Spenden" value={formatMoney(84_500)} format="money" sub={`Buchungsjahr ${YEAR}`} accentClass="bg-type-spende" />
	<StatCard label="Bescheinigungen" value="12" format="count" sub="ausgestellt" />
	<StatCard label="Durchschnitt" value={formatMoney(7_041)} format="money" sub="je Spende" />
{/snippet}

{#snippet summary()}
	<span class="truncate">Soll {formatMoney(124_200)}</span>
	<span class="ml-auto shrink-0 text-ink-500">3 offen</span>
{/snippet}

<!-- The meter decides its own inset: full-bleed runs the first segment into the
     card's corner radius, where a 4 px segment disappears. -->
{#snippet meter()}
	<div class="mx-3 flex h-1 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
		<span class="h-full bg-severity-success" style="width: 83%"></span>
		<span class="h-full bg-(--neutral-open)" style="width: 17%"></span>
	</div>
{/snippet}

<Story name="Playground" exportName="Playground" args={{ children: four }} />

<Story name="All variants" exportName="AllVariants" asChild>
	<div class="flex flex-col gap-8">
		<div>
			<p class="mb-2 text-caps-label">
				density="card" — N framed cards at every width
			</p>
			<StatCardStrip label="Beitrags-Kennzahlen" children={four} />
		</div>
		<div>
			<p class="mb-2 text-caps-label">
				density="compact" — below md ONE card with hairlines, from md cards again
			</p>
			<StatCardStrip density="compact" label="Beitrags-Kennzahlen" children={four} />
		</div>
		<div>
			<p class="mb-2 text-caps-label">
				Three tiles — the last takes the row instead of standing beside half an empty one
			</p>
			<StatCardStrip label="Spenden-Kennzahlen" children={three} />
		</div>
	</div>
</Story>

<Story name="States" exportName="States" asChild>
	<div class="flex flex-col gap-8">
		<div>
			<p class="mb-2 text-caps-label">
				Collapsible, closed — from md CSS opens the fold, because the button is not rendered there at all
			</p>
			<StatCardStrip density="compact" collapsible {summary} {meter} label="Beitrags-Kennzahlen" children={four} />
		</div>
		<div>
			<p class="mb-2 text-caps-label">No meter, no fold</p>
			<StatCardStrip density="compact" label="Beitrags-Kennzahlen" children={four} />
		</div>
	</div>
</Story>

<!--
	The rail. The frame is 2240 px on purpose: the rail axis only exists above the
	`rail` breakpoint (`--breakpoint-rail: 2240px`, packages/tokens/src/lib/tailwind.css:140). Same children,
	same DOM — only this container's axis changes.
-->
<Story name="Rail from 2240" exportName="Rail" asChild>
	<!-- The 2240 px canvas scrolls sideways inside the preview, so the scroller is
	     a named, focusable region: a keyboard reader has to be able to reach the
	     rail too (axe scrollable-region-focusable). The app never scrolls here —
	     at 2240 px the page is that wide. A scrolling region is the one case
	     where a tab stop on a non-control is right, hence the ignore. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="overflow-x-auto" role="region" aria-label="2240 px canvas, scrolls sideways" tabindex="0">
		<div class="rail:grid-cols-[minmax(0,1fr)_320px] grid gap-8" style="width: 2240px">
			<div class="rounded-xl border border-border bg-card p-8 text-sm text-ink-500">
				The list stands here — the strip beside it is the same strip.
			</div>
			<StatCardStrip orientation="rail" label="Beitrags-Kennzahlen" children={four} />
		</div>
	</div>
</Story>

{#snippet mixed()}
	<StatCard label="Soll" value={formatMoney(124_200)} format="money" sub={`Buchungsjahr ${YEAR}`} />
	<StatCard label="Eingegangen" value={formatMoney(103_500)} format="money" />
	<StatCard label="Offen" value={formatMoney(20_700)} format="money" sub="3 Mitglieder" />
	<StatCard label="Befreit" value={formatMoney(13_800)} format="money" />
{/snippet}

<!--
	The chapter blocks. `!dev` keeps them out of the sidebar; the MDX page pulls
	them in with <Canvas of={…}>. They stay in index.json so the axe check still
	sees them.
-->

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<StatCardStrip
					density="compact"
					collapsible
					{summary}
					{meter}
					label="Beitrags-Kennzahlen"
					children={four}
				/>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy}>
			{#snippet specimen()}
				<StatCardStrip
					density="compact"
					collapsible
					{summary}
					{meter}
					label="Beitrags-Kennzahlen"
					children={four}
				/>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="Sub-lines are all-or-none, and every amount in the strip is written the same way — the grammar the strip enforces."
			badWhy="Two tiles with a sub-line and two without give one strip two baselines; the eye reads the difference as meaning where there is none."
		/>
	{/snippet}
</Story>

{#snippet dodontGood()}
	<StatCardStrip label="Beitrags-Kennzahlen" children={four} />
{/snippet}

{#snippet dodontBad()}
	<StatCardStrip label="Beitrags-Kennzahlen" children={mixed} />
{/snippet}

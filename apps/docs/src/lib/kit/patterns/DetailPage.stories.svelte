<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import type { KitParameters } from "../kit-parameters";
	import Stage from "../handbuch/Stage.svelte";
	import DoDont from "../handbuch/DoDont.svelte";
	import RecordDetail from "../../../../../../packages/svelte/templates/record-detail/RecordDetail.svelte";
	import { states } from "../../../../../../packages/svelte/templates/record-detail/fixtures.js";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { CARD_SURFACE } from "@aurora/svelte/classes";
	import { IdChip } from "@aurora/svelte/id-chip";
	import { Money } from "@aurora/svelte/money-display";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { pageAt } from "../fixtures/router.svelte.js";

	const IMPORT_LINE = "The parts: PageShell · PageHeader · Money · StatusPill · IdChip · FactsTable · EntityRow · Timeline · StickyActionBar";

	const kit: KitParameters = {
		slug: "detail-page",
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose:
			"The detail page: one record on a page of its own. A head with its name, its figure and one line of facts, then the facts in cards, the history, and the decision someone takes on it.",
		lineage: "kit-original",
		source: "apps/docs/src/lib/kit/patterns/DetailPage.stories.svelte",
		anatomy: [
			{ n: 1, label: "The lane: PageShell, with the gutter and the width", selector: '[data-slot="page-shell-column"]' },
			{ n: 2, label: "The head: PageHeader with the way back, the name as h1, the figure and one line of facts", selector: '[data-slot="page-header"]' },
			{ n: 3, label: "The facts: a FactsTable in a card, one per section", selector: '[data-slot="facts-table"]' },
			{ n: 4, label: "The history: a Timeline beside the record on a wide page, under it on a phone", selector: '[data-slot="timeline"]' },
			{ n: 5, label: "The decision: one primary and one secondary in a StickyActionBar", selector: '[data-slot="sticky-action-bar"]' },
		],
		keymap: [],
		canon: [
			{ size: "Head", classes: "PageHeader: title and figure in one size on one baseline, on the page's ground", guard: "packages/svelte/src/lib/components/ui/page-header/page-header.test.ts" },
			{ size: "Card", classes: "CARD_SURFACE + px-(--card-pad), around facts only", guard: "tests/unit/karten-kanon.test.ts" },
		],
		tokens: ["--card", "--hairline", "--ink-900", "--ink-500"],
		related: ["PageShell", "PageHeader", "FactsTable", "StatusPill", "Timeline", "StickyActionBar"],
		guards: [
			"tests/unit/template-record-detail.test.ts",
			"tests/unit/aurora-templates.test.ts",
			"packages/svelte/src/lib/components/ui/facts-table/FactsTable.test.ts",
		],
		history: [
			{
				date: "2026-12-24",
				ruling:
					"The hand-built page gave way to the screen template record-detail. The head is PageHeader with the name, its figure and one line of facts, on the page's ground and in no card; cards hold the facts only.",
				ref: "packages/svelte/templates/record-detail/RecordDetail.svelte",
			},
			{
				date: "2026-10-28",
				ruling:
					"Detail heads are one card on the page ground: no tinted band, no gradient rule, no uppercase kicker, no cards inside the card. The identifier wears text-id beside the kind.",
				ref: "the reference app's invoice detail page",
			},
			{
				date: "2026-10-28",
				ruling:
					"Facts are FactsTable rows everywhere; a value that is a link, a pill or two lines is a FactsRow on the same grid instead of a hand-rolled dl.",
				ref: "packages/svelte/src/lib/components/ui/facts-table/FactsRow.svelte:1-16",
			},
		],
		knownIssues: [],
	};

	/** The template's own sample record, waiting for its decision. There is no server here, so a decision changes nothing. */
	const record = states({ go: () => {} })["default"];

	const { Story } = defineMeta({
		title: "Patterns/Detail page",
		tags: ["status:unverified"],
		parameters: {
			auroraRouter: { page: pageAt("/claims/CL-2026-0412") },
			kit,
		},
	});
</script>

<!-- The screen template as an app copies it, under the root an app gives it:
     the sample's language, currency and zone, on the sample's own day. No app
     shell stands around it here, so the shell offsets the pinned decision
     reads are zero. -->
{#snippet page()}
	<AuroraRoot
		locale="en-GB"
		currency="EUR"
		timeZone="Europe/Berlin"
		today={() => "2026-09-14"}
		class="bg-background"
		style="--tabbar-h: 0px; --fab-overhang: 0px; --sidebar-w: 0px; --sidebar-w-collapsed: 0px"
	>
		<RecordDetail {...record} />
	</AuroraRoot>
{/snippet}

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				{@render page()}
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="The head stands on the page: the name and the figure on one line, the status and the reference in one line of facts under it."
			badWhy="A card, a tinted band, an uppercase kicker and a gradient rule decorate the head; the reference shouts in a box, and the figure is missing."
		/>
	{/snippet}
</Story>

<Story name="Page" exportName="Page" parameters={{ layout: "fullscreen" }}>
	{#snippet template()}
		{@render page()}
	{/snippet}
</Story>

{#snippet headFigure()}<Money valueInCents={4_860} class="font-semibold" />{/snippet}

{#snippet headFacts()}
	<span class="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1">
		<StatusPill size="md" tone="info">New</StatusPill>
		<IdChip value="CL-2026-0412" />
		<span>Noor Castellan · sent 14 September 2026</span>
	</span>
{/snippet}

<!-- An <article> gives the header the scope a page's <main> gives it: bare, it
     would be a banner landmark of the canvas. -->
{#snippet dodontGood()}
	<article class="bg-background px-4 pt-4">
		<PageHeader
			headingLevel={2}
			title="Paint and brushes for the open day"
			back={{ href: "/claims", label: "Claims" }}
			figure={headFigure}
			meta={headFacts}
		/>
	</article>
{/snippet}

{#snippet dodontBad()}
	<div class="{CARD_SURFACE} overflow-clip">
		<div class="bg-gradient-brand-soft px-6 pt-6 pb-4">
			<p class="flex items-center gap-2 text-micro font-bold tracking-wider text-ink-500 uppercase">
				Claim <span class="rounded-inner bg-secondary px-1.5 py-0.5 font-mono">CL-2026-0412</span>
			</p>
			<p class="mt-1 text-display font-bold text-ink-900">Paint and brushes for the open day</p>
		</div>
		<div class="mx-6 mb-6 h-0.5 rounded-full bg-gradient-brand"></div>
	</div>
{/snippet}

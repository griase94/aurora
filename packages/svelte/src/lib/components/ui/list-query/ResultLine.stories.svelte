<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import ResultLine from "./ResultLine.svelte";
	import ViewTabs from "./ViewTabs.svelte";
	import ListStateLine from "../list-toolbar/ListStateLine.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import StateGrid from "$kit/list-query/StateGrid.svelte";
	import { KIT_FEED_DEF, KIT_INBOX_DEF, KIT_MEMBERS_DEF, auslageGet, kitVerein } from "$kit/fixtures/list-query/defs.js";
	import { buildIndex, runClientQuery } from "../../../engines/query/matcher.js";
	import { parse } from "../../../engines/query/codec.js";

	const IMPORT_LINE = 'import { ResultLine } from "@aurora/svelte/list-query";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "Answer the treasurer's next question in the ledger's own figures: how many, and how much.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/list-query/ResultLine.svelte",
		anatomy: [
			{ n: 1, label: "Count: „37 von 1.482“, tabular, crossfades in 150 ms", selector: '[data-testid="list-query-result"]' },
			{ n: 2, label: "Zurücksetzen: search, facets and view at once", selector: '[data-testid="list-query-reset"]' },
			{ n: 3, label: "Form B only: the sum on the money ruler, right-aligned to the amount column", selector: '[data-testid="list-query-sum"]' },
			{ n: 4, label: "The status region: announced 500 ms after the last change", selector: '[data-testid="list-query-announce"]' },
		],
		canon: [
			{ size: "line", classes: "min-h-10, text-body, reserved height (CLS 0)", guard: "ResultLine.test.ts" },
			{ size: "busy line", classes: "h-0.5 under the line, only after 1 s", guard: "ResultLine.test.ts" },
		],
		tokens: ["--ink-900", "--ink-700", "--ink-500", "--einnahme-text", "--money-expense-text"],
		related: ["Components/Data display/List query/QueryRow", "Components/Data display/List query/NoResults", "Components/Feedback/Callout"],
		guards: ["packages/svelte/src/lib/components/ui/list-query/ResultLine.test.ts"],
		knownIssues: [],
		history: [
			{ date: "2026-10-28", ruling: "Born (result-line B behind RESULT_LINE). It takes over the count of ListStateLine, which stays as a deprecated alias until the next major version." },
			{ date: "2026-11-02", ruling: "The owner's result-line pick A ships: the line says the count and „Zurücksetzen“, no sum. B (with the sum) and C stay switchable through `form`." },
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/List query/ResultLine",
		component: ResultLine,
		tags: ["status:stable"],
		parameters: { kit },
	});

	const yearHref = (y: number) => `#jahr-${y}`;
	const base = { total: 37, totalAll: 1482, sumCents: 128450 };
	// The Inbox over the fixture, Geprüft and Abgelehnt together: the sum is
	// „zu erstatten“, so the rejected ones are counted in the 37 but summed
	// nowhere.
	const inbox = runClientQuery(
		buildIndex(KIT_INBOX_DEF, kitVerein().verein.auslagen, { get: auslageGet }),
		parse(KIT_INBOX_DEF, "status=geprueft,abgelehnt")
	);
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template()}
		<div class="w-full max-w-284"><ResultLine def={KIT_MEMBERS_DEF} result={base} filtered onReset={() => {}} /></div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Stage storyId={c.id} kit={c.parameters.kit}>
			{#snippet specimen()}<div class="w-full max-w-2xl"><ResultLine def={KIT_MEMBERS_DEF} result={base} filtered onReset={() => {}} /></div>{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Anatomy parts={c.parameters.kit.anatomy ?? []}>
			<!-- Form B, so every part (the sum too) has a place to point at. -->
			{#snippet specimen()}<div class="w-full max-w-2xl"><ResultLine def={KIT_MEMBERS_DEF} result={base} filtered onReset={() => {}} form="B" /></div>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="States" exportName="States">
	{#snippet template()}
		<StateGrid
			frames={[
				{ id: "all", label: "Unfiltered: the collection and its noun" },
				{ id: "count", label: "Filtered: the count only (shipped)" },
				{ id: "sum", label: "With the sum on the amount column" },
				{ id: "mixed", label: "B, a mixed list: plus and minus apart, in their money roles" },
				{ id: "inbox", label: "B, an Inbox: „zu erstatten“ leaves the rejected Auslagen out of the sum" },
				{ id: "hint", label: "Partial applicability: the honesty hint" },
				{ id: "year", label: "Few hits here, more in another Buchungsjahr" },
				{ id: "busy", label: "Refining past a second: the 2px line" },
				{ id: "error", label: "The server query failed" },
				{ id: "offline", label: "Offline (a server list)" },
				{ id: "long", label: "Many and long: 1.482 of 12.345, a five-digit sum" },
			]}
		>
			{#snippet frame(id)}
				{#if id === "all"}
					<ResultLine def={KIT_MEMBERS_DEF} result={{ ...base, total: 1482, sumCents: 9876500 }} filtered={false} />
				{:else if id === "sum"}
					<ResultLine def={KIT_MEMBERS_DEF} result={base} filtered onReset={() => {}} form="B" />
				{:else if id === "mixed"}
					<ResultLine def={KIT_FEED_DEF} result={{ total: 412, totalAll: 4987, sumCents: { plus: 2345000, minus: 1876040 } }} filtered onReset={() => {}} form="B" />
				{:else if id === "inbox"}
					<ResultLine def={KIT_INBOX_DEF} result={inbox} filtered onReset={() => {}} form="B" />
				{:else if id === "count"}
					<ResultLine def={KIT_MEMBERS_DEF} result={base} filtered onReset={() => {}} />
				{:else if id === "hint"}
					<ResultLine def={KIT_FEED_DEF} result={{ total: 211, totalAll: 4987, sumCents: { plus: 0, minus: 1234500 } }} filtered onReset={() => {}} hint="Beiträge haben keinen Status, sie sind ausgeblendet." />
				{:else if id === "year"}
					<ResultLine def={KIT_INBOX_DEF} result={{ total: 1, totalAll: 1500, sumCents: 1250, scopeElsewhere: [{ year: 2025, count: 4 }] }} filtered onReset={() => {}} {yearHref} />
				{:else if id === "busy"}
					<ResultLine def={KIT_INBOX_DEF} result={{ total: 214, totalAll: 1500, sumCents: 4523190 }} filtered onReset={() => {}} pending />
				{:else if id === "error"}
					<ResultLine def={KIT_INBOX_DEF} result={{ total: 214, totalAll: 1500, sumCents: 4523190 }} filtered onReset={() => {}} status="error" onRetry={() => {}} />
				{:else if id === "offline"}
					<ResultLine def={KIT_INBOX_DEF} result={{ total: 214, totalAll: 1500, sumCents: 4523190 }} filtered onReset={() => {}} status="offline" />
				{:else}
					<ResultLine def={KIT_MEMBERS_DEF} result={{ total: 1482, totalAll: 12345, sumCents: 9876543 }} filtered onReset={() => {}} />
				{/if}
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>

<!-- Outside a list the lines ask the window for their form, and their box takes the width of what stands in it. For the width spec. -->
<Story name="Lines alone" exportName="LinesAlone" asChild>
	{#snippet lines(part: "result" | "state" | "views")}
		{#if part === "result"}
			<ResultLine def={KIT_MEMBERS_DEF} result={base} filtered onReset={() => {}} form="B" />
		{:else if part === "state"}
			<ListStateLine resultCount={3} totalCount={20} summaryText="Open" onReset={() => {}}>
				{#snippet chips()}<span data-testid="alone-chip" class="text-sm">Status: open</span>{/snippet}
			</ListStateLine>
		{:else}
			<ViewTabs views={[{ id: "open", label: "Open", params: "" }]} active="open" hrefFor={() => "#"} onSelect={() => {}} onSave={() => {}} />
		{/if}
	{/snippet}
	<div class="flex flex-col gap-6">
		{#each ["result", "state", "views"] as const as part (part)}
			<div data-testid="alone-block-{part}">{@render lines(part)}</div>
			<div data-testid="alone-narrow-{part}" class="w-80 max-w-full">{@render lines(part)}</div>
			<div data-testid="alone-fit-{part}" class="w-fit max-w-full">{@render lines(part)}</div>
			<div data-testid="alone-cell-{part}" class="grid grid-cols-[auto_1fr]">{@render lines(part)}<span>Next</span></div>
			<div data-testid="alone-row-{part}" class="flex items-center gap-2">{@render lines(part)}<button type="button">Next</button></div>
		{/each}
	</div>
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Two figures in their own roles: the Einnahmen and the Ausgaben of the filtered set, each with its sign and its word."
			badWhy="One pink net figure. It hides both sums and spends the brand colour on a number (Pink Is Chrome, Identity Never Signals)."
		>
			{#snippet good()}<div class="w-96"><ResultLine def={KIT_FEED_DEF} result={{ total: 412, totalAll: 4987, sumCents: { plus: 2345000, minus: 1876040 } }} filtered form="B" /></div>{/snippet}
			{#snippet bad()}<p class="text-body"><span class="font-medium">412 von 4.987</span> · <span class="font-semibold text-primary-text">+4.689,60 €</span></p>{/snippet}
		</DoDont>
	{/snippet}
</Story>

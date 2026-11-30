<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import FacetRail from "./FacetRail.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import QueryHarness from "$kit/list-query/QueryHarness.svelte";
	import { KIT_INBOX_DEF, auslageGet, kitVerein } from "$kit/fixtures/list-query/defs.js";

	const IMPORT_LINE = 'import { FacetRail } from "@aurora/svelte/list-query";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "Every facet open at once in the ultrawide's rail, so the spare width becomes the board user's filter panel.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/list-query/FacetRail.svelte",
		anatomy: [
			{ n: 1, label: "The panel: a card in PageShell's 320px rail, from 2240px", selector: '[data-slot="facet-rail"]' },
			{ n: 2, label: "One section per facet, the sheet's bodies, applied at once", selector: '[data-testid="list-query-rail"]' },
		],
		tokens: ["--card", "--card-pad", "--hairline"],
		related: ["PageShell", "Components/Data display/List query/FilterSheet"],
		guards: ["packages/svelte/src/lib/components/ui/list-query/FilterSheet.test.ts"],
		knownIssues: [],
		history: [
			{ date: "2026-10-28", ruling: "Born. At 3440 the rail turns the lost island into the filter panel; the row keeps only its search." },
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/List query/FacetRail",
		component: FacetRail,
		tags: ["status:stable"],
		parameters: { kit },
	});

	const v = kitVerein();
	const ctx = { scopeYear: 2026, today: "2026-10-28" };
</script>

{#snippet live(search: string)}
	<QueryHarness def={KIT_INBOX_DEF} rows={v.verein.auslagen} get={auslageGet} {ctx} {search}>
		{#snippet children({ query, snap })}
			<div class="w-80 max-w-full">
				<FacetRail
					facets={snap.def.facets.filter((f) => f.key !== "status")}
					values={snap.state.filters}
					onChange={(k, nv) => query.setFilter(k, nv)}
					onReset={() => query.reset()}
					counts={snap.result.facetCounts}
					options={v.inboxOptions}
					recent={{ mitglied: v.recentMembers }}
					{ctx}
				/>
			</div>
		{/snippet}
	</QueryHarness>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template()}{@render live("?kategorie=Bewirtung&betragMin=5000")}{/snippet}
</Story>
<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Stage storyId={c.id} kit={c.parameters.kit}>{#snippet specimen()}{@render live("?kategorie=Bewirtung")}{/snippet}</Stage>
	{/snippet}
</Story>
<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Anatomy parts={c.parameters.kit.anatomy ?? []}>{#snippet specimen()}{@render live("")}{/snippet}</Anatomy>
	{/snippet}
</Story>
<Story name="States" exportName="States">
	{#snippet template()}
		<!-- One rail per page (one „Filter“ landmark): the resting rail is the
		     Overview above; this frame sets three facets. -->
		<div data-state-frame="active" class="flex flex-col gap-2"><p class="text-meta text-ink-500">Three facets set (standalone, with `onReset`: „Alle zurücksetzen“)</p>{@render live("?kategorie=Bewirtung,Porto&betragMin=5000&belegFehlt=true")}</div>
	{/snippet}
</Story>
<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="At 3440 the list keeps its readable measure and the rail beside it holds every facet, counted."
			badWhy="A 1,136px list centred in 3,440px of wash: a lost island, with the filters still behind popovers."
		>
			{#snippet good()}<p class="text-body text-ink-700">List · rail with every facet</p>{/snippet}
			{#snippet bad()}<p class="text-body text-ink-700">List alone in the middle</p>{/snippet}
		</DoDont>
	{/snippet}
</Story>

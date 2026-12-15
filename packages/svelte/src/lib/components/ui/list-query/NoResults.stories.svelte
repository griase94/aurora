<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import NoResults from "./NoResults.svelte";
	import { EmptyState } from "../empty-state/index.js";
	import { Button } from "../button/index.js";
	import type { ActiveFilterItem } from "./labels.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import StateGrid from "$kit/list-query/StateGrid.svelte";
	import { KIT_INBOX_DEF, KIT_MEMBERS_DEF } from "$kit/fixtures/list-query/defs.js";

	const IMPORT_LINE = 'import { NoResults } from "@aurora/svelte/list-query";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "The answer when a search or a filter hides everything: the query echoed, the filters removable, the way back counted.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/list-query/NoResults.svelte",
		anatomy: [
			{ n: 1, label: "EmptyState variant=no-results: quiet, the plain search glyph", selector: '[data-testid="list-query-no-results"]' },
			{ n: 2, label: "The active filters, each removable", selector: '[data-slot="active-filters"]' },
			{ n: 3, label: "Up to two relax offers with real counts", selector: '[aria-label="Weniger eng suchen"]' },
			{ n: 4, label: "One reset: „Alle Filter zurücksetzen“, „Alles zurücksetzen“ with a search, „Suche leeren“ for a search alone", selector: '[data-testid="list-query-no-results-reset"]' },
		],
		tokens: ["--muted", "--ink-900", "--ink-500", "--primary-text"],
		related: ["Components/Feedback/EmptyState", "Components/Data display/List query/ResultLine", "Components/Data display/List query/ActiveFilters"],
		guards: ["packages/svelte/src/lib/components/ui/list-query/NoResults.test.ts"],
		knownIssues: [],
		history: [
			{ date: "2026-10-28", ruling: "Born on EmptyState no-results. Quiet, as the no-results sub-pick recommends; never a joke at a dead end." },
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/List query/NoResults",
		component: NoResults,
		tags: ["status:stable"],
		parameters: { kit },
	});

	const items: ActiveFilterItem[] = [
		{ key: "eingereicht", label: "Eingereicht", value: "Oktober 2026", full: "Eingereicht: Oktober 2026" },
		{ key: "betrag", label: "Betrag", value: "ab 500,00 €", full: "Betrag: ab 500,00 €" },
		{ key: "belegFehlt", label: "Beleg fehlt", value: "", full: "Beleg fehlt", flag: true },
	];
	const relax = [
		{ facetKey: "eingereicht", count: 12 },
		{ facetKey: "betrag", count: 3 },
	];
	const yearHref = (y: number) => `#jahr-${y}`;
	const noop = () => {};
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template()}
		<div class="w-full max-w-2xl">
			<NoResults headingLevel={3} def={KIT_INBOX_DEF} q="Anna Mueler" {items} result={{ totalAll: 1500, relax }} onRemove={noop} onReset={noop} onRelax={noop} />
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Stage storyId={c.id} kit={c.parameters.kit}>
			{#snippet specimen()}
				<div class="w-full max-w-2xl">
					<NoResults headingLevel={3} def={KIT_INBOX_DEF} q="" {items} result={{ totalAll: 1500, relax }} onRemove={noop} onReset={noop} onRelax={noop} />
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Anatomy parts={c.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-full max-w-2xl">
					<NoResults headingLevel={3} def={KIT_INBOX_DEF} q="" {items} result={{ totalAll: 1500, relax }} onRemove={noop} onReset={noop} onRelax={noop} />
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="States" exportName="States">
	{#snippet template()}
		<StateGrid
			frames={[
				{ id: "search", label: "A search with a typo: the query echoed" },
				{ id: "filters", label: "Filters: chips, two relax offers, one reset" },
				{ id: "year", label: "Nothing this year, something in 2025" },
				{ id: "empty", label: "The collection itself is empty: first use instead" },
				{ id: "inline", label: "Inline, in a detail tab" },
				{ id: "long", label: "A long query and a long name" },
			]}
		>
			{#snippet frame(id)}
				{#if id === "search"}
					<NoResults headingLevel={3} def={KIT_MEMBERS_DEF} q="Anna Mueler" items={[]} result={{ totalAll: 2000 }} onRemove={noop} onReset={noop} />
				{:else if id === "filters"}
					<NoResults headingLevel={3} def={KIT_INBOX_DEF} q="" {items} result={{ totalAll: 1500, relax }} onRemove={noop} onReset={noop} onRelax={noop} />
				{:else if id === "year"}
					<NoResults
						headingLevel={3}
						def={KIT_INBOX_DEF}
						q="Sommerfest"
						items={[{ key: "q", label: "Suche", value: "„Sommerfest“", full: "Suche: „Sommerfest“" }]}
						result={{ totalAll: 1500, scopeElsewhere: [{ year: 2025, count: 2 }] }}
						onRemove={noop}
						onReset={noop}
						{yearHref}
					/>
				{:else if id === "empty"}
					<NoResults headingLevel={3} def={KIT_INBOX_DEF} q="" items={[]} result={{ totalAll: 0 }} onRemove={noop} onReset={noop}>
						{#snippet empty()}
							<EmptyState headingLevel={3} title="Noch keine Auslagen" description="Sobald jemand eine Auslage einreicht, landet sie hier.">
								{#snippet action()}<Button size="cta">Auslage erfassen</Button>{/snippet}
							</EmptyState>
						{/snippet}
					</NoResults>
				{:else if id === "inline"}
					<NoResults headingLevel={3} def={KIT_INBOX_DEF} q="" items={items.slice(0, 1)} result={{ totalAll: 40, relax: relax.slice(0, 1) }} onRemove={noop} onReset={noop} onRelax={noop} size="inline" />
				{:else}
					<NoResults
						headingLevel={3}
						def={KIT_MEMBERS_DEF}
						q="Maximiliane von Hohenzollern-Sigmaringen-Wittelsbach"
						items={[
							// The search is echoed as a chip too, as in the year frame.
							{ key: "q", label: "Suche", value: "„Maximiliane von Hohenzollern-Sigmaringen-Wittelsbach“", full: "Suche: „Maximiliane von Hohenzollern-Sigmaringen-Wittelsbach“" },
							{ key: "role", label: "Mitgliedsart", value: "Ordentliches Mitglied, Fördermitglied", full: "Mitgliedsart: Ordentliches Mitglied, Fördermitglied" },
						]}
						result={{ totalAll: 2000, relax: [{ facetKey: "role", count: 1 }] }}
						onRemove={noop}
						onReset={noop}
						onRelax={noop}
					/>
				{/if}
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>
<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="It names what was asked, shows what narrows it, and counts the way out („Ohne Eingereicht: 12 Treffer“)."
			badWhy="„Keine Treffer.“ alone is a dead end: no echo to spot the typo, no chip to undo, no count for what would help."
		>
			{#snippet good()}<div class="w-80"><NoResults headingLevel={3} def={KIT_INBOX_DEF} q="" items={items.slice(0, 1)} result={{ totalAll: 1500, relax: relax.slice(0, 1) }} onRemove={noop} onReset={noop} onRelax={noop} size="inline" /></div>{/snippet}
			{#snippet bad()}<p class="w-80 py-6 text-center text-body text-ink-500">Keine Treffer.</p>{/snippet}
		</DoDont>
	{/snippet}
</Story>

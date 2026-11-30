<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import ActiveFilters from "./ActiveFilters.svelte";
	import { activeFilterItems } from "./labels.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import QueryHarness from "$kit/list-query/QueryHarness.svelte";
	import StateGrid from "$kit/list-query/StateGrid.svelte";
	import { KIT_INBOX_DEF, auslageGet, kitVerein } from "$kit/fixtures/list-query/defs.js";

	const IMPORT_LINE = 'import { ActiveFilters } from "@aurora/svelte/list-query";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "Say what narrows the list, once, each part removable: a chip band, or the phone's one line.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/list-query/ActiveFilters.svelte",
		anatomy: [
			{ n: 1, label: "Band: FilterChips removable, „Label · Wert ×“", selector: '[data-form="band"]' },
			{ n: 2, label: "Phone summary: values only, then „Bearbeiten“", selector: '[data-form="summary"]' },
		],
		keymap: [
			{ keys: "Backspace / Delete", effect: "Removes the focused chip; focus moves to its neighbour", provenBy: "Band" },
		],
		tokens: ["--ink-700"],
		related: ["Components/Choice/FilterChips", "Components/Data display/List query/QueryRow"],
		guards: ["packages/svelte/src/lib/components/ui/FilterChips.test.ts", "tests/unit/list-query/labels.test.ts"],
		knownIssues: [],
		history: [
			{ date: "2026-10-28", ruling: "Born on FilterChips removable. Chip state and URL are one thing; one „Alle zurücksetzen“." },
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/List query/ActiveFilters",
		component: ActiveFilters,
		tags: ["status:stable"],
		parameters: { kit },
	});

	const v = kitVerein();
	const ctx = { scopeYear: 2026, today: "2026-10-28" };
	const SEARCH = "?q=Bewirtung&eingereichtVon=2026-10-01&eingereichtBis=2026-10-31&betragMin=5000&belegFehlt=true";
</script>

{#snippet live(form: "band" | "summary", search: string)}
	<QueryHarness def={KIT_INBOX_DEF} rows={v.verein.auslagen} get={auslageGet} {ctx} {search}>
		{#snippet children({ query, snap, lf })}
			<ActiveFilters
				items={activeFilterItems(snap.def, snap.state, v.inboxOptions, { includeSearch: true, format: lf })}
				onRemove={(k) => (k === "q" ? (query.setDraft(""), query.flushSearch()) : query.setFilter(k, null))}
				onReset={() => query.reset()}
				{form}
				onEdit={() => {}}
			/>
		{/snippet}
	</QueryHarness>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template()}{@render live("band", SEARCH)}{/snippet}
</Story>
<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Stage storyId={c.id} kit={c.parameters.kit}>{#snippet specimen()}{@render live("band", SEARCH)}{/snippet}</Stage>
	{/snippet}
</Story>
<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Anatomy parts={c.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<div class="flex flex-col gap-4">{@render live("band", SEARCH)}{@render live("summary", SEARCH)}</div>{/snippet}
		</Anatomy>
	{/snippet}
</Story>
<Story name="Band" exportName="Band">
	{#snippet template()}
		<StateGrid
			frames={[
				{ id: "one", label: "One filter: its × is the reset" },
				{ id: "many", label: "Several: „Alle zurücksetzen“ from two on" },
				{ id: "long", label: "A long value truncates; the full one is the title" },
			]}
		>
			{#snippet frame(id)}
				{#if id === "one"}{@render live("band", "?belegFehlt=true")}
				{:else if id === "many"}{@render live("band", SEARCH)}
				{:else}{@render live("band", `?mitglied=${v.inboxOptions.mitglied[0]!.value}&kategorie=Bewirtung,Reisekosten,Veranstaltungen,Bankgebühren`)}{/if}
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>
<Story name="Summary" exportName="Summary">
	{#snippet template()}<div class="w-full max-w-sm">{@render live("summary", SEARCH)}</div>{/snippet}
</Story>
<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Each filter is said in words and can go on its own; one „Alle zurücksetzen“ ends them all."
			badWhy="„3 Filter aktiv“ hides which three, and taking one away means opening the panel again."
		>
			{#snippet good()}{@render live("band", "?betragMin=5000&belegFehlt=true")}{/snippet}
			{#snippet bad()}<p class="text-body text-ink-700">3 Filter aktiv</p>{/snippet}
		</DoDont>
	{/snippet}
</Story>

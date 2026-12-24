<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import FacetBody from "./FacetBody.svelte";
	import EnumFacet from "./EnumFacet.svelte";
	import EntityFacet from "./EntityFacet.svelte";
	import DateRangeFacet from "./DateRangeFacet.svelte";
	import MoneyRangeFacet from "./MoneyRangeFacet.svelte";
	import type { FacetDef, FacetValue } from "../../../engines/query/types.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import StateGrid from "$kit/list-query/StateGrid.svelte";
	import BodyFrame from "$kit/list-query/BodyFrame.svelte";
	import { KIT_FEED_DEF, KIT_INBOX_DEF, KIT_MEMBERS_DEF, kitVerein } from "$kit/fixtures/list-query/defs.js";

	const IMPORT_LINE = 'import { FacetBody } from "@aurora/svelte/list-query";';

	const kit: KitParameters = {
		slug: "facet-body",
		importLine: IMPORT_LINE,
		usage: "FacetBody",
		status: "stable",
		purpose: "The control inside a facet, one per kind, the same body in a popover, a phone sheet section and the rail.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/list-query/FacetBody.svelte",
		anatomy: [
			{ n: 1, label: "Enum, up to seven options: the filter pills with their counts", selector: '[data-slot="filter-chips"]' },
			{ n: 2, label: "Enum, more than seven: a searchable checkbox list, picks pinned on top", selector: '[data-slot="enum-facet-list"]' },
			{ n: 3, label: "Entity: an inline combobox, recent picks first", selector: '[data-slot="entity-facet"]' },
			{ n: 4, label: "Date range: presets, the month grid where declared, Von and Bis", selector: '[data-slot="date-range-facet"]' },
			{ n: 5, label: "Money range: von and bis in the app's money, applied on Enter or blur", selector: '[data-slot="money-range-facet"]' },
		],
		keymap: [
			{ keys: "← → (enum, single)", effect: "Moves the selection along the radiogroup", provenBy: "Enum" },
			{ keys: "Space (enum, multiple)", effect: "Toggles the focused chip (aria-pressed)", provenBy: "Enum" },
			{ keys: "↓ ↑ Enter (entity)", effect: "Moves through the names and picks one; focus stays in the search", provenBy: "Entity" },
			{ keys: "Enter (money)", effect: "Applies the typed range", provenBy: "Money" },
		],
		canon: [
			{ size: "row", classes: "min-h-11 pointer-fine:min-h-10 for every option row, checkbox and entity row", guard: "FacetBodies.test.ts" },
			{ size: "field", classes: "FIELD_CLASS, 44px, for search, Von/Bis and the money fields", guard: "control-height-canon.test.ts" },
		],
		tokens: ["--muted", "--ink-500", "--ink-700", "--primary-text", "--field-edge"],
		related: ["Components/Choice/FilterChips", "Components/Fields/Combobox", "Components/Fields/DateField", "Components/Data display/List query/FilterSheet"],
		guards: ["packages/svelte/src/lib/components/ui/list-query/FacetBodies.test.ts", "tests/unit/list-query/row-model.test.ts"],
		knownIssues: [],
		history: [
			{ date: "2026-10-28", ruling: "Born. One body per facet kind, three hosts; bodies load per kind on first open." },
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/List query/Facet bodies",
		component: FacetBody,
		tags: ["status:stable"],
		parameters: { kit },
	});

	const v = kitVerein();
	const ctx = { scopeYear: 2026, today: "2026-10-28" };
	const f = (def: { facets: readonly FacetDef[] }, key: string) => def.facets.find((x) => x.key === key)!;
	/** A Kategorie a Verein really names this long, beside the fixture's eight. */
	const LONG_OPTION = "Fahrt- und Übernachtungskosten für Fortbildungen beim Landesverband";
	const longOptions = [...v.inboxOptions.kategorie, { value: LONG_OPTION, label: LONG_OPTION }].sort((a, b) => a.label.localeCompare(b.label, "de"));
	const ledgerMonths: FacetDef = { kind: "date-range", key: "monat", label: "Monat", months: true, presets: ["year"] };
</script>

<!-- Through FacetBody, as every host renders a body: the specimen shows the
     one „… zurücksetzen“ footer a facet with a value ends in. -->
<!-- The Anatomy draws the kinds directly: its pins are placed once on mount,
     and a body FacetBody loads lazily would arrive after them. -->
{#snippet raw(Comp: typeof EnumFacet, facet: FacetDef, start: FacetValue | undefined, extra: Record<string, unknown> = {})}
	<BodyFrame title={facet.label} heading={facet.kind !== "flag"} {start}>
		{#snippet children(value, set)}
			<Comp {facet} {value} onChange={set} idPrefix="kb-{facet.key}" {ctx} {...extra} />
		{/snippet}
	</BodyFrame>
{/snippet}

{#snippet body(facet: FacetDef, start: FacetValue | undefined, extra: Record<string, unknown> = {})}
	<BodyFrame title={facet.label} heading={facet.kind !== "flag"} {start}>
		{#snippet children(value, set)}
			<FacetBody {facet} {value} onChange={set} idPrefix="kb-{facet.key}" {ctx} {...extra} />
		{/snippet}
	</BodyFrame>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template()}{@render body(f(KIT_FEED_DEF, "sphere"), undefined, { counts: v.counts.sphere })}{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Stage storyId={c.id} kit={c.parameters.kit}>
			{#snippet specimen()}{@render body(f(KIT_FEED_DEF, "sphere"), { kind: "enum", values: ["ideeller"] }, { counts: v.counts.sphere })}{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Anatomy parts={c.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<!-- items-start: each card its own height (a stretched card left
				     a block of empty card under Sphäre). The date part is the
				     ledgers' „Monat“: presets, the month grid AND Von/Bis, so its
				     pin shows everything its legend line names, beside a heading
				     short enough to leave the pin room. -->
				<div class="grid items-start gap-4 md:grid-cols-2">
					{@render raw(EnumFacet, f(KIT_FEED_DEF, "sphere"), undefined, { counts: v.counts.sphere })}
					{@render raw(EnumFacet, f(KIT_INBOX_DEF, "kategorie"), { kind: "enum", values: ["Porto"] }, { options: v.inboxOptions.kategorie, counts: v.counts.kategorie })}
					{@render raw(EntityFacet, f(KIT_INBOX_DEF, "mitglied"), undefined, { options: v.inboxOptions.mitglied, recent: v.recentMembers })}
					{@render raw(DateRangeFacet, ledgerMonths, undefined)}
					{@render raw(MoneyRangeFacet, f(KIT_INBOX_DEF, "betrag"), { kind: "money-range", min: 5000 })}
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Enum" exportName="Enum">
	{#snippet template()}
		<StateGrid
			frames={[
				{ id: "chips", label: "Up to seven options: pills with counts, here under „Beitrag: überfällig“ (a zero count is an outline)" },
				{ id: "single", label: "Single-select: a radiogroup with „Alle“" },
				{ id: "long", label: "More than seven: search, picks pinned on top" },
				{ id: "wrap", label: "A long option label wraps to two lines in its row (the list form)" },
			]}
		>
			{#snippet frame(id)}
				{#if id === "chips"}
					{@render body(f(KIT_MEMBERS_DEF, "role"), { kind: "enum", values: ["mitglied", "fördermitglied"] }, { counts: v.counts.roleUeberfaellig })}
				{:else if id === "single"}
					{@render body(f(KIT_MEMBERS_DEF, "beitrag"), { kind: "enum", values: ["offen"] }, { counts: v.counts.beitrag })}
				{:else if id === "long"}
					{@render body(f(KIT_INBOX_DEF, "kategorie"), { kind: "enum", values: ["Reisekosten", "Porto"] }, { options: v.inboxOptions.kategorie, counts: v.counts.kategorie })}
				{:else}
					{@render body(f(KIT_INBOX_DEF, "kategorie"), undefined, { options: longOptions, counts: { ...v.counts.kategorie, [LONG_OPTION]: 3 } })}
				{/if}
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>

<Story name="Entity" exportName="Entity">
	{#snippet template()}
		<StateGrid
			frames={[
				{ id: "recent", label: "Nothing typed: picks and recent ones first" },
				{ id: "picked", label: "Multiple: two picked" },
			]}
		>
			{#snippet frame(id)}
				{#if id === "recent"}
					{@render body(f(KIT_INBOX_DEF, "mitglied"), undefined, { options: v.inboxOptions.mitglied, recent: v.recentMembers })}
				{:else}
					{@render body({ ...f(KIT_INBOX_DEF, "mitglied"), multiple: true } as FacetDef, { kind: "entity", ids: v.recentMembers.slice(0, 2) }, { options: v.inboxOptions.mitglied, recent: v.recentMembers })}
				{/if}
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>

<!-- A typo in the picker: the no-match line is a sentence beside the input,
     never an option-less listbox (axe runs on this state after the play). -->
<Story
	name="Entity, no match"
	exportName="EntityNoMatch"
	play={async ({ canvasElement, userEvent }) => {
		// FacetBody loads the body lazily: wait for it, never query at once
		// (a synchronous query threw on every load, unseen).
		const input = await waitFor(() => {
			const el = canvasElement.querySelector<HTMLInputElement>('[data-slot="entity-facet"] input');
			if (!el) throw new Error("the picker's input must render");
			return el;
		});
		await userEvent.type(input, "zzzz");
		if (canvasElement.querySelector('[data-slot="entity-facet"] [role="listbox"]')) {
			throw new Error("no listbox without options");
		}
	}}
>
	{#snippet template()}
		<div class="w-[min(24rem,100%)]">
			{@render body(f(KIT_INBOX_DEF, "mitglied"), undefined, { options: v.inboxOptions.mitglied, recent: v.recentMembers })}
		</div>
	{/snippet}
</Story>

<Story name="Date range" exportName="DateRange">
	{#snippet template()}
		<StateGrid
			frames={[
				{ id: "presets", label: "Presets against today and the Buchungsjahr" },
				{ id: "months", label: "With the month grid (the ledgers' „Monat“)" },
				{ id: "open", label: "Open on one side: „ab 01.10.2026“" },
			]}
		>
			{#snippet frame(id)}
				{#if id === "presets"}
					{@render body(f(KIT_INBOX_DEF, "eingereicht"), { kind: "date-range", von: "2026-10-01", bis: "2026-10-31" })}
				{:else if id === "months"}
					{@render body(ledgerMonths, { kind: "date-range", von: "2026-03-01", bis: "2026-03-31" })}
				{:else}
					{@render body(f(KIT_INBOX_DEF, "rechnungsdatum"), { kind: "date-range", von: "2026-10-01" })}
				{/if}
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>

<Story
	name="Money"
	exportName="Money"
	play={async ({ canvas, userEvent }) => {
		// The bodies arrive lazily (FacetBody): find, never get.
		const max = (await canvas.findAllByTestId("kb-betrag-max"))[1]!;
		await userEvent.clear(max);
		await userEvent.type(max, "20{Enter}");
		// The specimen proves the refusal it is captioned with (edge,
		// icon, sentence), so a play that stops short fails here.
		await waitFor(() => expect(max).toHaveAttribute("aria-invalid", "true"));
	}}
>
	{#snippet template()}
		<StateGrid
			frames={[
				{ id: "valid", label: "A range, typed the German way" },
				{ id: "invalid", label: "Refused: Bis under Von (edge, icon, sentence)" },
			]}
		>
			{#snippet frame(id)}
				{#if id === "valid"}
					{@render body(f(KIT_INBOX_DEF, "betrag"), { kind: "money-range", min: 5000, max: 10000 })}
				{:else}
					{@render body(f(KIT_INBOX_DEF, "betrag"), { kind: "money-range", min: 5000 })}
				{/if}
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>

<Story name="Flag" exportName="Flag">
	{#snippet template()}
		<StateGrid
			frames={[
				{ id: "off", label: "Off: „egal“, its count beside the statement" },
				{ id: "on", label: "On: the list narrows, and the facet's one reset follows" },
			]}
		>
			{#snippet frame(id)}
				{@render body(f(KIT_INBOX_DEF, "belegFehlt"), id === "on" ? { kind: "flag", on: true } : undefined, { counts: v.counts.belegFehlt })}
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Counts are disjunctive: each option says what the list holds if you add it, with this facet's own picks set aside."
			badWhy="A wall of checkboxes with no counts. Nobody can tell which one leads to an empty list."
		>
			{#snippet good()}{@render body(f(KIT_FEED_DEF, "sphere"), { kind: "enum", values: ["ideeller"] }, { counts: v.counts.sphere })}{/snippet}
			{#snippet bad()}{@render body(f(KIT_INBOX_DEF, "kategorie"), undefined, { options: v.inboxOptions.kategorie })}{/snippet}
		</DoDont>
	{/snippet}
</Story>

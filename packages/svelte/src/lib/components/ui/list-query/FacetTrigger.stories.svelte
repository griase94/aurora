<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { waitFor, within } from "storybook/test";
	import FacetTrigger from "./FacetTrigger.svelte";
	import FacetPopover from "./FacetPopover.svelte";
	import FacetMenu from "./FacetMenu.svelte";
	import { facetValueLabel } from "./labels.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import QueryHarness from "$kit/list-query/QueryHarness.svelte";
	import StateGrid from "$kit/list-query/StateGrid.svelte";
	import { KIT_INBOX_DEF, auslageGet, kitVerein } from "$kit/fixtures/list-query/defs.js";

	const IMPORT_LINE = 'import { FacetTrigger, FacetPopover, FacetMenu } from "@aurora/svelte/list-query";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "One facet in the query row, showing its value where it is changed, with its own × to clear it.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/list-query/FacetTrigger.svelte",
		anatomy: [
			{ n: 1, label: "Hull: 44px on a phone, 40px from md", selector: '[data-slot="facet-trigger"]' },
			{ n: 2, label: "Trigger: „Status: Offen, Geprüft“, the value truncates at about 28ch", selector: '[data-slot="facet-trigger-button"]' },
			{ n: 3, label: "Clear: its own button, 24px, 44px hit area on a coarse pointer", selector: '[data-slot="facet-trigger-clear"]' },
		],
		keymap: [
			{ keys: "Enter / Space", effect: "Opens the facet's popover; focus moves onto it, the next Tab to its first control; Tab past the last closes it and walks on", provenBy: "Keyboard" },
			{ keys: "Esc", effect: "Closes the popover and returns focus to the trigger", provenBy: "Keyboard" },
			{ keys: "Tab", effect: "Walks from the trigger to its × and on to the next trigger (the popover does not trap focus)", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "hull", classes: "min-h-11 pointer-fine:min-h-10", guard: "FacetTrigger.test.ts" },
			{ size: "capsule", classes: "min-h-[34px] pointer-fine:min-h-[30px] rounded-full text-body font-semibold (the filter pill)", guard: "FacetTrigger.test.ts" },
		],
		tokens: ["--pill-edge-ring", "--pill-fill-hover", "--pill-fill-on", "--au-primary-tint", "--au-selected-text", "--au-primary-edge", "--au-chosen-fill", "--secondary", "--ring"],
		related: ["Components/Choice/FilterChips", "Components/Data display/List query/Facet bodies", "Components/Data display/List query/QueryRow"],
		guards: ["packages/svelte/src/lib/components/ui/list-query/FacetTrigger.test.ts", "tests/unit/list-query/row-model.test.ts"],
		knownIssues: [],
		history: [
			{ date: "2026-10-28", ruling: "Born. The active tone is facet-trigger tone behind TRIGGER_TONE; the brand tint with a Rose Ink label ships until the owner picks." },
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/List query/FacetTrigger",
		component: FacetTrigger,
		tags: ["status:stable"],
		parameters: { kit },
	});

	const v = kitVerein();
	const ctx = { scopeYear: 2026, today: "2026-10-28" };
	const TONES = ["a", "b", "c"] as const;
	const TONE_NAME = { a: "a · pink fill", b: "b · brand tint, Rose Ink (shipped)", c: "c · Lilac Mist, ink" } as const;
</script>

{#snippet row(tone: "a" | "b" | "c", search: string)}
	<QueryHarness def={KIT_INBOX_DEF} rows={v.verein.auslagen} get={auslageGet} {ctx} {search}>
		{#snippet children({ query, snap, lf })}
			{@const menuKeys = ["projekt", "rechnungsdatum", "belegFehlt"]}
			<div class="flex flex-wrap items-center gap-1">
				{#each ["mitglied", "eingereicht", "betrag", "kategorie"] as key (key)}
					{@const facet = snap.def.facets.find((f) => f.key === key)!}
					{@const value = snap.state.filters[key]}
					<FacetPopover
						{facet}
						{value}
						valueLabel={value ? facetValueLabel(facet, value, v.inboxOptions, lf) : ""}
						onChange={(nv) => query.setFilter(key, nv)}
						counts={snap.result.facetCounts?.[key]}
						options={v.inboxOptions[key as keyof typeof v.inboxOptions]}
						recent={key === "mitglied" ? v.recentMembers : undefined}
						{ctx}
						{tone}
					/>
				{/each}
				<!-- `+ Filter` counts what it holds, as the QueryRow passes it: a
				     set „Beleg fehlt“ inside the menu reads „+ Filter 1“ outside. -->
				<FacetMenu
					facets={snap.def.facets.filter((f) => menuKeys.includes(f.key))}
					values={snap.state.filters}
					onChange={(k, nv) => query.setFilter(k, nv)}
					counts={snap.result.facetCounts}
					options={v.inboxOptions}
					{ctx}
					label="+ Filter"
					activeCount={menuKeys.filter((k) => snap.state.filters[k] !== undefined).length}
				/>
			</div>
		{/snippet}
	</QueryHarness>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template()}{@render row("b", "?kategorie=Bewirtung,Reisekosten")}{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Stage storyId={c.id} kit={c.parameters.kit}>
			{#snippet specimen()}{@render row("b", "?kategorie=Bewirtung,Reisekosten&betragMin=5000")}{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Anatomy parts={c.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<FacetTrigger facetKey="status" label="Status" value="Offen, Geprüft" onClear={() => {}} />
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="States" exportName="States">
	{#snippet template()}
		<StatesRow
			states={["ruhe", "hover", "fokus", "gedrueckt"]}
			rule="Inactive is the off pill with a chevron; active shows its value and trades the chevron for its own ×. The box never changes size between states."
			ruleSource="FacetTrigger.svelte, TONE"
		>
			{#snippet specimen()}
				<div class="flex flex-wrap items-center gap-1">
					<FacetTrigger facetKey="status" label="Status" />
					<FacetTrigger facetKey="betrag" label="Betrag" value="ab 50,00 €" onClear={() => {}} />
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<!-- The three active tones, one trigger and a row of four. -->
<Story name="Tones" exportName="Tones">
	{#snippet template()}
		<StateGrid frames={TONES.map((t) => ({ id: t, label: TONE_NAME[t], wide: true }))} columns={1}>
			{#snippet frame(id)}
				{@const tone = id as "a" | "b" | "c"}
				<div class="flex flex-col gap-2">
					<div class="flex flex-wrap items-center gap-1">
						<FacetTrigger facetKey="t1" label="Mitglied" value="Leonie Schaefer" onClear={() => {}} {tone} />
						<FacetTrigger facetKey="t2" label="Eingereicht" value="Oktober 2026" onClear={() => {}} {tone} />
						<FacetTrigger facetKey="t3" label="Betrag" value="50,00 € – 100,00 €" onClear={() => {}} {tone} />
						<FacetTrigger facetKey="t4" label="Kategorie" value="Bewirtung, Reisekosten" onClear={() => {}} {tone} />
					</div>
					<div class="flex flex-wrap items-center gap-1">
						<FacetTrigger facetKey="t5" label="Mitglied" {tone} />
						<FacetTrigger facetKey="t6" label="Eingereicht" value="Oktober 2026" onClear={() => {}} {tone} />
						<FacetTrigger facetKey="t7" label="Betrag" {tone} />
						<FacetTrigger facetKey="t8" label="Beleg fehlt" active onClear={() => {}} {tone} />
					</div>
				</div>
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>

<Story name="Long values" exportName="LongValues">
	{#snippet template()}
		<div class="flex max-w-full flex-wrap items-center gap-1">
			<FacetTrigger facetKey="zweck" label="Zweckbindung" value="Jugendfreizeit Sommerlager Garmisch-Partenkirchen 2026" onClear={() => {}} />
			<FacetTrigger facetKey="sphere" label="Sphäre" value="Wirtschaftlicher Geschäftsbetrieb, Vermögensverwaltung" onClear={() => {}} />
			<FacetTrigger facetKey="mitglied" label="Mitglied" value="Maximiliane von Hohenzollern-Sigmaringen" onClear={() => {}} />
			<FacetTrigger facetKey="betrag" label="Betrag" value="1.234.567,89 € – 2.345.678,90 €" onClear={() => {}} />
		</div>
	{/snippet}
</Story>

<Story
	name="Open"
	exportName="Open"
	play={async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByTestId("list-query-trigger-kategorie"));
		await within(document.body).findByTestId("list-query-popover-kategorie");
	}}
>
	{#snippet template()}<div class="pb-96">{@render row("b", "?kategorie=Bewirtung")}</div>{/snippet}
</Story>

<Story
	name="Menu"
	exportName="Menu"
	play={async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByTestId("list-query-add-filter"));
		await within(document.body).findByTestId("list-query-menu");
	}}
>
	{#snippet template()}<div class="pb-96">{@render row("b", "?belegFehlt=true")}</div>{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		const trigger = canvas.getByTestId("list-query-trigger-kategorie");
		trigger.focus();
		await userEvent.keyboard("{Enter}");
		const pop = await within(document.body).findByTestId("list-query-popover-kategorie");
		await waitFor(() => {
			if (!pop.contains(document.activeElement)) throw new Error("Opening must move focus into the popover");
		});
		await userEvent.keyboard("{Escape}");
		await waitFor(() => {
			if (document.activeElement !== trigger) throw new Error("Esc must return focus to the trigger");
		});
	}}
>
	{#snippet template()}<div class="pb-96">{@render row("b", "")}</div>{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The trigger says what it holds. A board member sees „Betrag: ab 50,00 €“ where they would change it."
			badWhy="„Filter (3)“ alone hides which three; Baymard measured showing only a count as one of the worst applied-filter patterns."
		>
			{#snippet good()}
				<div class="flex flex-wrap gap-1">
					<FacetTrigger facetKey="g1" label="Status" value="Offen" onClear={() => {}} />
					<FacetTrigger facetKey="g2" label="Betrag" value="ab 50,00 €" onClear={() => {}} />
				</div>
			{/snippet}
			{#snippet bad()}
				<span class="inline-flex h-[30px] items-center rounded-full bg-card px-3 text-body font-semibold text-ink-700 shadow-(--pill-edge-ring)">Filter (3)</span>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

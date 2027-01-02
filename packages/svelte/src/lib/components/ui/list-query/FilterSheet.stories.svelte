<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { waitFor, within } from "storybook/test";
	import FilterSheet from "./FilterSheet.svelte";
	import { parse } from "../../../engines/query/codec.js";
	import { runClientQuery } from "../../../engines/query/matcher.js";
	import OverlayScope from "../overlay/OverlayScope.svelte";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";
	import { FRAMED } from "../overlay-motion/framed.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import FilterSheetDemo from "$kit/list-query/FilterSheetDemo.svelte";
	import StateGrid from "$kit/list-query/StateGrid.svelte";
	import { AuroraRoot, historyRouter } from "../context/index.js";
	import { KIT_INBOX_DEF, auslageGet, kitVerein } from "$kit/fixtures/list-query/defs.js";
	import { buildIndex } from "../../../engines/query/matcher.js";

	const IMPORT_LINE = 'import { FilterSheet } from "@aurora/svelte/list-query";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "Every facet of a list in one overlay, a bottom sheet on a phone and a centred dialog from 40rem, changes collected until “Show N results”.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/list-query/FilterSheet.svelte",
		anatomy: [
			{ n: 1, label: "Dialog: docked under 40rem (a drag closes it), centred from there; Back closes both", selector: '[data-testid="list-query-sheet"]' },
			{ n: 2, label: "One section per facet; an entity drills in, never a second sheet", selector: '[data-slot="sheet-section"]' },
			{ n: 3, label: "Footer: Reset and the one pink “Show N results”, live", selector: '[data-testid="list-query-sheet-apply"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Stays inside the sheet (modal) and reaches the footer last", provenBy: "Keyboard" },
			{ keys: "Enter on “Show N results”", effect: "Applies the whole batch as one history entry and closes the sheet", provenBy: "Keyboard" },
			{ keys: "Esc / Back", effect: "Closes without applying; focus returns to „Filter (n)“", provenBy: "Keyboard" },
		],
		canon: [{ size: "footer", classes: "two size=cta buttons, 44px, sticky under the scrolling sections", guard: "FilterSheet.test.ts" }],
		tokens: ["--background", "--hairline", "--primary"],
		related: ["Components/Overlays/Dialog", "Components/Data display/List query/Facet bodies", "Components/Data display/List query/QueryRow"],
		guards: ["packages/svelte/src/lib/components/ui/list-query/FilterSheet.test.ts", "apps/docs/tests/kit/filter-sheet.spec.ts"],
		knownIssues: [],
		history: [
			{ date: "2026-10-28", ruling: "Born. The sheet batches with a live count (decided by craft: Baymard, Carbon, NSW); the quick row outside it stays instant." },
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/List query/FilterSheet",
		component: FilterSheet,
		tags: ["status:stable"],
		parameters: { kit },
	});

	const v = kitVerein();
	const ctx = { scopeYear: 2026, today: "2026-10-28" };
	const index = buildIndex(KIT_INBOX_DEF, v.verein.auslagen, { get: auslageGet });
	const count = (s: Parameters<typeof runClientQuery>[1]) => runClientQuery(index, s, { ctx }).total;
	const stateOf = (q: string) => parse(KIT_INBOX_DEF, new URLSearchParams(q));
	const counts = runClientQuery(index, stateOf(""), { ctx }).facetCounts;
</script>

{#snippet sheet(to: HTMLElement, q: string, openFacet: string | null = null, fixed: number | null = null)}
	<FilterSheet
		def={KIT_INBOX_DEF}
		committed={stateOf(q)}
		isOpen={() => true}
		onclose={() => {}}
		onApply={() => {}}
		count={fixed === null ? count : () => fixed}
		{counts}
		options={v.inboxOptions}
		recent={{ mitglied: v.recentMembers }}
		{ctx}
		exclude={["status"]}
		{openFacet}
		portalProps={{ to }}
		contentProps={FRAMED}
	/>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template()}
		<OverlayFrame height="54rem">{#snippet children(to)}{@render sheet(to, "betragMin=5000")}{/snippet}</OverlayFrame>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Stage storyId={c.id} kit={c.parameters.kit}>
			{#snippet specimen()}
				<OverlayFrame height="54rem">{#snippet children(to)}{@render sheet(to, "kategorie=Bewirtung")}{/snippet}</OverlayFrame>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Anatomy parts={c.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<OverlayFrame height="54rem">{#snippet children(to)}{@render sheet(to, "")}{/snippet}</OverlayFrame>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<!-- The sheet's states: open with a live count, drilled into an entity, zero hits. -->
<Story name="States" exportName="States">
	{#snippet template()}
		<StateGrid
			columns={3}
			frames={[
				{ id: "open", label: "Open: the live count on the one pink button" },
				{ id: "drill", label: "An entity drills in, inside the same sheet" },
				{ id: "zero", label: "Zero hits: „Keine Treffer“, still enabled" },
			]}
		>
			{#snippet frame(id)}
				<OverlayFrame height="54rem">
					{#snippet children(to)}
						{#if id === "open"}
							{@render sheet(to, "kategorie=Bewirtung,Reisekosten")}
						{:else if id === "drill"}
							{@render sheet(to, "", "mitglied")}
						{:else}
							{@render sheet(to, "betragMin=9000000&belegFehlt=true")}
						{/if}
					{/snippet}
				</OverlayFrame>
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>

<!-- Opened from a page, by the window's own width: a bottom sheet under 40rem,
     a centred dialog from there. The open state is a history entry, so Back
     closes it; the Handbook's own router keeps no history. -->
<Story name="In the page" exportName="InThePage">
	{#snippet template()}
		<AuroraRoot router={historyRouter()}><FilterSheetDemo /></AuroraRoot>
	{/snippet}
</Story>

<!-- Three facets and a count that is a request (400 ms): the sheet is as high
     as its sections, and the button keeps its width while it counts. -->
<Story name="Few facets" exportName="FewFacets">
	{#snippet template()}
		<AuroraRoot router={historyRouter()}><FilterSheetDemo facets="few" latencyMs={400} portalTo="#few-facets-host" /><div id="few-facets-host"></div></AuroraRoot>
	{/snippet}
</Story>

<!-- `presentation="docked"`: the bottom sheet at every width (QueryRow takes
     it as `sheetPresentation`). -->
<Story name="Docked" exportName="Docked">
	{#snippet template()}
		<AuroraRoot router={historyRouter()}><FilterSheetDemo presentation="docked" /></AuroraRoot>
	{/snippet}
</Story>

<!-- A size of your own: a `max-w-*` or `max-h-*` class in `contentProps`
     replaces the sheet's, docked and centred. -->
<Story name="Own size" exportName="OwnSize">
	{#snippet template()}
		<AuroraRoot router={historyRouter()}><FilterSheetDemo contentProps={{ class: "max-h-96 max-w-96" }} /></AuroraRoot>
	{/snippet}
</Story>

<!-- In an OverlayScope lower than the window: its box decides the place and
     the height, so the header and the act stay inside it. -->
<Story name="In a scope" exportName="InAScope">
	{#snippet template()}
		<AuroraRoot router={historyRouter()}>
			<OverlayScope class="overflow-hidden rounded-surface bg-background shadow-elev-1" style="width: 744px; max-width: 100%; height: 600px"><FilterSheetDemo /></OverlayScope>
		</AuroraRoot>
	{/snippet}
</Story>

<!-- The target scale is 2,000 members: a four-digit count stays on one line
     at 390 and at 320, where the reset gives its words to the count. -->
<Story name="Four-digit count" exportName="FourDigitCount">
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			{#each [320, 390] as w (w)}
				<div style:width="{w}px" class="max-w-full shrink-0" data-testid="sheet-width-{w}">
					<p class="mb-2 text-meta text-ink-500">{w} px</p>
					<OverlayFrame height="40rem">{#snippet children(to)}{@render sheet(to, "", null, 2000)}{/snippet}</OverlayFrame>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvasElement, userEvent }) => {
		const body = within(canvasElement);
		const apply = await body.findByTestId("list-query-sheet-apply");
		await waitFor(() => {
			if (!/Show\s\d[\d,]*\sresults?/.test(apply.textContent ?? "")) throw new Error("the apply button must name the live count");
		});
		apply.focus();
		await userEvent.keyboard("{Enter}");
	}}
>
	{#snippet template()}
		<OverlayFrame height="54rem">{#snippet children(to)}{@render sheet(to, "")}{/snippet}</OverlayFrame>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="One button says what applying gives („37 Treffer anzeigen“), and it never dies: zero hits applies too and shows the way back."
			badWhy="„Fertig“ says nothing about the result, and a list that reshuffles under the thumb with every tap is the flicker the sheet exists to avoid."
		>
			{#snippet good()}<span class="inline-flex h-11 items-center rounded-control bg-primary px-5 font-semibold text-primary-foreground">37 Treffer anzeigen</span>{/snippet}
			{#snippet bad()}<span class="inline-flex h-11 items-center rounded-control bg-primary px-5 font-semibold text-primary-foreground">Fertig</span>{/snippet}
		</DoDont>
	{/snippet}
</Story>

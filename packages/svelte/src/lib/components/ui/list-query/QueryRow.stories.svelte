<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { within, waitFor } from "storybook/test";
	import QueryRow from "./QueryRow.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import StateGrid from "$kit/list-query/StateGrid.svelte";
	import QueryScreen from "$kit/list-query/QueryScreen.svelte";
	import QuerySelectionBar from "$kit/list-query/QuerySelectionBar.svelte";
	import { statefulPushState, pageAt } from "$kit/fixtures/router.svelte.js";
	import { KIT_MEMBERS_DEF, kitVerein } from "$kit/fixtures/list-query/defs.js";
	import type { ListQueryController } from "./controller.js";

	const IMPORT_LINE = 'import { QueryRow } from "@aurora/svelte/list-query";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "The one query row of a list: search, facets, sort, views and the result line, laid out by tier and by width.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/list-query/QueryRow.svelte",
		anatomy: [
			{ n: 1, label: "Views (Full tier): tabs above the row", selector: '[data-slot="view-tabs"]' },
			{ n: 2, label: "Search: the scope hint, suggestions for amounts, dates, IDs, names", selector: '[data-slot="search-field"]' },
			{ n: 3, label: "Facet triggers: as many primaries as fit, measured; the rest in „+ Filter“", selector: '[data-testid="list-query-triggers"]' },
			{ n: 4, label: "Quick row: the one facet a list is read by („Beitrag 2026“)", selector: '[data-testid^="list-query-quick-"]' },
			{ n: 5, label: "ResultLine: „37 von 1.482 · offen 1.284,50 €“ and Zurücksetzen", selector: '[data-slot="result-line"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Views → search → triggers → + Filter → sort → quick row → result line's reset → the list", provenBy: "Keyboard" },
			{ keys: "/", effect: "Opt-in (`slashShortcut`, with its off switch in Einstellungen): focuses the search from anywhere that is not itself editable or inside a dialog", provenBy: "Keyboard" },
			{ keys: "Enter / Space on a trigger", effect: "Opens its popover; focus moves onto the popover, the next Tab to its first control; Esc returns focus to the trigger", provenBy: "Keyboard" },
			{ keys: "Tab / Shift+Tab (past the last control, or before the first)", effect: "Closes the popover through its trigger and walks on in the row: focus never drops to the page", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "search", classes: "40px field (44px on touch), up to 400px from 1440 (basis 25rem)", guard: "ListHead.query.test.ts" },
			{ size: "trigger", classes: "pill 34/30 with a 44px hit area", guard: "FacetTrigger.test.ts" },
		],
		tokens: ["--field-edge", "--brand-tint", "--au-selected-text", "--selection", "--ink-700", "--ink-900"],
		related: [
			"Components/Data display/List query/Overview",
			"Components/Data display/ListHead",
			"Components/Data display/List query/SearchField",
			"Components/Data display/List query/FacetTrigger",
			"Components/Data display/List query/ResultLine",
		],
		guards: [
			"packages/svelte/src/lib/components/ui/list-toolbar/ListHead.query.test.ts",
			"tests/unit/list-query/row-model.test.ts",
			"tests/unit/list-query/tier.test.ts",
		],
		knownIssues: [],
		history: [
			{ date: "2026-10-28", ruling: "Born. Recommended options ship behind knobs (facet-trigger tone b, saved-view-scope b); the owner picks." },
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/List query/QueryRow",
		component: QueryRow,
		tags: ["status:stable"],
		parameters: {
			kit,
			layout: "fullscreen",
			// The phone's filter sheet keeps its open state in the router's
			// state (ListHead's history-backed sheet); the Handbuch's router
			// only logs a write by default, so these make the sheet really
			// open and close.
			auroraRouter: {
				page: pageAt("/app/mitglieder"),
				pushState: statefulPushState,
				replaceState: statefulPushState,
			},
		},
	});

	const v = kitVerein();
	const NO_VIEWS = { ...KIT_MEMBERS_DEF, views: undefined };
	const longProjekt = [...v.inboxOptions.projekt].sort((a, b) => b.label.length - a.label.length)[0]!.value;
	const longKategorie = [...v.inboxOptions.kategorie].sort((a, b) => b.label.length - a.label.length)[0]!.value;
	const refine = (q: ListQueryController<unknown>) => q.setFilter("belegFehlt", { kind: "flag", on: true });
</script>

<!-- The Handbuch has no tab bar and no FAB under the screen: their offsets
     are zero here, so the selection's phone foot sits on the viewport's
     bottom edge, as it sits on the tab bar in the app. -->
{#snippet screen(children: import("svelte").Snippet, wide = false)}
	<div class={["mx-auto w-full px-4 py-6 sm:px-6 sm:[--au-page-pad:1.5rem] md:px-8 md:[--au-page-pad:2rem]", wide ? "max-w-[100rem]" : "max-w-[75rem]"]} style="--tabbar-h: 0px; --fab-overhang: 0px; --au-list-max-width: none">{@render children()}</div>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template()}
		{#snippet body()}<QueryScreen kind="members" />{/snippet}
		{@render screen(body)}
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]} parameters={{ layout: "padded" }}>
	{#snippet template(_args, c)}
		<Stage storyId={c.id} kit={c.parameters.kit}>{#snippet specimen()}<div class="px-4 sm:px-6 sm:[--au-page-pad:1.5rem] md:px-0 md:[--au-page-pad:0rem]"><QueryScreen kind="inbox" search="?kategorie=Bewirtung" cap={4} /></div>{/snippet}</Stage>
	{/snippet}
</Story>
<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]} parameters={{ layout: "padded" }}>
	{#snippet template(_args, c)}
		<Anatomy parts={c.parameters.kit.anatomy ?? []}>{#snippet specimen()}<div class="px-4 sm:px-6 sm:[--au-page-pad:1.5rem] md:px-0 md:[--au-page-pad:0rem]"><QueryScreen kind="members" search="?beitrag=offen" cap={3} /></div>{/snippet}</Anatomy>
	{/snippet}
</Story>

<!-- The tier rule: the layer grows with the collection, never per screen. -->
<Story name="Tiers" exportName="Tiers">
	{#snippet template()}
		{#snippet body()}
			<StateGrid
				frames={[
					{ id: "quiet", label: "Quiet · 6 Mitglieder: nothing, the list is the answer" },
					{ id: "search", label: "Search · 25: the field and the quick row" },
					{ id: "facets", label: "Facets · 120: triggers, + Filter and sort" },
					{ id: "full", label: "Full · 2.000: views and the sum" },
				]}
				columns={1}
			>
				{#snippet frame(id)}
					{#if id === "quiet"}<QueryScreen kind="members" def={NO_VIEWS} size={6} cap={3} searchLabel="Mitglieder durchsuchen (Quiet)" />
					{:else if id === "search"}<QueryScreen kind="members" def={NO_VIEWS} size={25} cap={3} searchLabel="Mitglieder durchsuchen (Search)" />
					{:else if id === "facets"}<QueryScreen kind="members" def={NO_VIEWS} size={120} cap={3} searchLabel="Mitglieder durchsuchen (Facets)" />
					{:else}<QueryScreen kind="members" cap={3} searchLabel="Mitglieder durchsuchen (Full)" />{/if}
				{/snippet}
			</StateGrid>
		{/snippet}
		{@render screen(body)}
	{/snippet}
</Story>

<Story name="Many" exportName="Many">
	{#snippet template()}{#snippet body()}<QueryScreen kind="inbox" />{/snippet}{@render screen(body)}{/snippet}
</Story>
<!-- The most a line holds: a view switch, the search, the filters, the sort and the page's actions. -->
<Story name="With tools" exportName="WithTools">
	{#snippet template()}{#snippet body()}<QueryScreen kind="members" tools />{/snippet}{@render screen(body)}{/snippet}
</Story>
<Story name="Filtered" exportName="Filtered">
	{#snippet template()}{#snippet body()}<QueryScreen kind="inbox" search="?kategorie=Bewirtung&betragMin=5000" />{/snippet}{@render screen(body)}{/snippet}
</Story>
<Story name="Searched" exportName="Searched">
	{#snippet template()}{#snippet body()}<QueryScreen kind="members" search="?q=mueller" />{/snippet}{@render screen(body)}{/snippet}
</Story>
<Story name="Loading" exportName="Loading">
	{#snippet template()}{#snippet body()}<QueryScreen kind="inbox" loading />{/snippet}{@render screen(body)}{/snippet}
</Story>
<Story name="Refining" exportName="Refining">
	{#snippet template()}{#snippet body()}<QueryScreen kind="inbox" latencyMs={600000} kick={refine} />{/snippet}{@render screen(body)}{/snippet}
</Story>
<Story name="No results" exportName="NoResultsState">
	{#snippet template()}{#snippet body()}<QueryScreen kind="members" search="?q=Anna%20Mueler&role=f%C3%B6rdermitglied&status=ausgetreten" />{/snippet}{@render screen(body)}{/snippet}
</Story>
<Story name="Partial" exportName="Partial">
	{#snippet template()}{#snippet body()}<QueryScreen kind="feed" search="?belegFehlt=true" hint="Spenden haben keinen Beleg-Status, sie sind ausgeblendet." />{/snippet}{@render screen(body)}{/snippet}
</Story>
<Story name="Error" exportName="ErrorState">
	{#snippet template()}{#snippet body()}<QueryScreen kind="inbox" search="?kategorie=Bewirtung" status="error" />{/snippet}{@render screen(body)}{/snippet}
</Story>
<Story name="Offline" exportName="Offline">
	{#snippet template()}{#snippet body()}<QueryScreen kind="inbox" search="?kategorie=Bewirtung" status="offline" />{/snippet}{@render screen(body)}{/snippet}
</Story>
<Story name="Long values" exportName="LongValues">
	{#snippet template()}
		{#snippet body()}<QueryScreen kind="inbox" search="?projekt={encodeURIComponent(longProjekt)}&kategorie={encodeURIComponent(longKategorie)}&eingereichtFrom=2026-01-01&eingereichtTo=2026-06-30" />{/snippet}
		{@render screen(body)}
	{/snippet}
</Story>
<Story name="Selection" exportName="Selection">
	{#snippet template()}{#snippet body()}<QueryScreen kind="members" search="?beitrag=offen" selecting="visible" />{/snippet}{@render screen(body)}{/snippet}
</Story>
<Story name="Select all matching" exportName="SelectionAll">
	{#snippet template()}{#snippet body()}<QueryScreen kind="members" search="?beitrag=offen" selecting="all" />{/snippet}{@render screen(body)}{/snippet}
</Story>
<!-- From 2240px the FacetRail docks beside the list; below it, the row as always. -->
<Story name="Rail" exportName="Rail">
	{#snippet template()}{#snippet body()}<QueryScreen kind="inbox" search="?kategorie=Bewirtung" rail />{/snippet}{@render screen(body, true)}{/snippet}
</Story>
<Story
	name="Phone sheet"
	exportName="PhoneSheet"
	play={async ({ canvasElement, userEvent }) => {
		const body = within(canvasElement);
		const button = await body.findByTestId("list-query-filter-button");
		if (getComputedStyle(button).display === "none") return;
		await userEvent.click(button);
		await waitFor(() => {
			if (!document.querySelector('[data-testid="list-query-sheet"]')) throw new Error("the sheet must open");
		});
	}}
>
	{#snippet template()}{#snippet body()}<QueryScreen kind="inbox" search="?kategorie=Bewirtung" />{/snippet}{@render screen(body)}{/snippet}
</Story>

<!--
	A whole list page (head, key figures, query row, rows) at every value of
	`narrowBy`. At full width `self` differs from the others in a window of 744 px, none at 1024.
-->
<Story
	name="Narrow by"
	exportName="NarrowBy"
	argTypes={{
		narrowBy: { control: "inline-radio", options: ["either", "window", "self"], description: "The list head's `narrowBy`: the row in it follows." },
		selecting: { control: "boolean", description: "Story arg, not a component prop: a selection runs." },
		filtered: { control: "boolean", description: "Story arg, not a component prop: a filter is set." },
		tools: { control: "boolean", description: "Story arg, not a component prop: a view switch and two actions." },
	} as never}
	args={{ narrowBy: "either", selecting: false, filtered: false, tools: true } as never}
>
	{#snippet template(args)}
		{@const a = args as unknown as { narrowBy: "either" | "window" | "self"; selecting: boolean; filtered: boolean; tools: boolean }}
		{#snippet body()}
			{#key `${a.selecting} ${a.filtered}`}
				<QueryScreen
					kind="members"
					narrowBy={a.narrowBy}
					selectionBar={QuerySelectionBar}
					figures
					tools={a.tools}
					search={a.selecting || a.filtered ? "?beitrag=offen" : undefined}
					selecting={a.selecting ? "visible" : undefined}
				/>
			{/key}
		{/snippet}
		{@render screen(body)}
	{/snippet}
</Story>

<!-- The three anatomies on the same list. -->
<Story name="Anatomies" exportName="Anatomies">
	{#snippet template()}
		{#snippet body()}
			<StateGrid
				columns={1}
				frames={[
					{ id: "B", label: "B · Facetten in der Zeile (shipped)" },
					{ id: "A", label: "A · Ein Filter-Knopf, chips in a band" },
					{ id: "C", label: "C · Suchfeld mit Tokens" },
				]}
			>
				{#snippet frame(id)}
					<QueryScreen kind="inbox" search="?kategorie=Bewirtung&betragMin=5000" anatomy={id as "A" | "B" | "C"} cap={3} searchLabel="Auslagen durchsuchen ({id})" />
				{/snippet}
			</StateGrid>
		{/snippet}
		{@render screen(body)}
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvasElement, userEvent }) => {
		const body = within(canvasElement);
		const input = await body.findByTestId("list-query-search");
		if (getComputedStyle(input).display === "none" || input.offsetParent === null) return;
		(document.activeElement as HTMLElement | null)?.blur();
		await userEvent.keyboard("/");
		await waitFor(() => {
			if (document.activeElement !== input) throw new Error("/ must focus the search (slashShortcut)");
		});
		await userEvent.type(input, "mueller");
		await userEvent.keyboard("{Escape}");
	}}
>
	{#snippet template()}{#snippet body()}<QueryScreen kind="members" slashShortcut />{/snippet}{@render screen(body)}{/snippet}
</Story>
<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]} parameters={{ layout: "padded" }}>
	{#snippet template()}
		<DoDont
			goodWhy="Each active facet is its own trigger, showing its value where it is changed; one click opens it, one × removes it."
			badWhy="A query language in the field („status:offen betrag>50“): rare board users would have to learn a syntax to do what one trigger does."
		>
			{#snippet good()}<div class="px-4 sm:px-6 sm:[--au-page-pad:1.5rem] md:px-0 md:[--au-page-pad:0rem]"><QueryScreen kind="inbox" search="?kategorie=Bewirtung" cap={2} /></div>{/snippet}
			{#snippet bad()}<p class="rounded-control bg-secondary px-3 py-2.5 font-mono text-body text-ink-700">status:offen betrag&gt;50 kategorie:"Bewirtung"</p>{/snippet}
		</DoDont>
	{/snippet}
</Story>

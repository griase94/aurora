<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { within } from "storybook/test";
	import ViewTabs from "./ViewTabs.svelte";
	import { emptyState, serialize, viewState } from "../../../engines/query/codec.js";
	import type { CustomView } from "./prefs.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import QueryHarness from "$kit/list-query/QueryHarness.svelte";
	import StateGrid from "$kit/list-query/StateGrid.svelte";
	import { KIT_INBOX_DEF, auslageGet, kitVerein } from "$kit/fixtures/list-query/defs.js";

	const IMPORT_LINE = 'import { ViewTabs } from "@aurora/svelte/list-query";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "Named views, the main shortcut for people who come rarely: tabs above the query row, “changed” once edited.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/list-query/ViewTabs.svelte",
		anatomy: [
			{ n: 1, label: "Tabs: real links (?ansicht=…), the brand rule of every tab", selector: '[data-slot="view-tabs"]' },
			{ n: 2, label: "„+ Ansicht“: saves the current question under a name", selector: '[data-testid="list-query-view-add"]' },
			{ n: 3, label: "„geändert“ with Speichern, Als neue Ansicht, Verwerfen", selector: '[data-testid="list-query-view-dirty"]' },
		],
		keymap: [
			{ keys: "← →", effect: "Moves between the views (roving focus), the strip resting on each one whole; Enter opens one", provenBy: "Overflow" },
			{ keys: "Enter (in the name field)", effect: "Saves the view", provenBy: "Save" },
		],
		tokens: ["--primary", "--selection", "--ink-500", "--ink-700"],
		related: ["Components/Choice/Tabs", "Components/Data display/List query/QueryRow"],
		guards: ["packages/svelte/src/lib/components/ui/list-query/ViewTabs.test.ts", "tests/unit/list-query/row-model.test.ts"],
		knownIssues: [],
		history: [
			{ date: "2026-10-28", ruling: "Born (view-tabs B behind VIEW_PLACEMENT; saved-view-scope sharing behind VIEW_SHARING). Views use ?ansicht= because Mitglieder owns ?view=matrix." },
			{ date: "2026-11-02", ruling: "The owner's view-tabs note (B is shipped): overflow scrolls at every width. The active view rests whole (an over-long name ends in an ellipsis), the arrow keys walk the strip, the actions stay pinned outside the scroller, and below 48rem „Löschen“ is a named bin so the strip keeps the room." },
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/List query/ViewTabs",
		component: ViewTabs,
		tags: ["status:stable"],
		parameters: { kit },
	});

	const v = kitVerein();
	const ctx = { scopeYear: 2026, today: "2026-10-28" };
	const SAVED: CustomView[] = [
		{ id: "large-amounts", label: "Large amounts", params: "betragMin=50000", scope: "shared" },
		{ id: "my-review", label: "My review list", params: "status=offen&belegFehlt=true", scope: "personal" },
	];
	/** view-tabs's overflow case: twelve long view names on one strip. */
	const LONG: CustomView[] = [
		"Membership fees open 2026 board",
		"Overdue membership contributions",
		"Donation receipts outstanding",
		"Youth department summer camp",
		"Volunteer allowance for coaches",
		"Annual accounts and cash audit",
		"Donations in kind winter bazaar",
		"Travel expense reimbursements",
		"Neighbourhood festival main event",
		"Head office stationery supplies",
		"General assembly invitations",
		"Regional association grant requests"
	].map((label, i) => ({ id: `long-${i + 1}`, label, params: `betragMin=${(i + 1) * 1000}`, scope: "personal" as const }));
	const longHref = (id: string) => (id ? `#ansicht=${id}` : "#");
</script>

{#snippet live(search: string, placement: "A" | "B" | "C" = "B", sharing: "a" | "b" | "c" = "b", indicator: "brand" | "selection" = "brand")}
	<QueryHarness def={KIT_INBOX_DEF} rows={v.verein.auslagen} get={auslageGet} {ctx} {search} customViews={SAVED}>
		{#snippet children({ query, snap })}
			<ViewTabs
				views={snap.def.views ?? []}
				custom={SAVED}
				active={snap.state.view}
				dirty={snap.viewDirty}
				saveable={!snap.state.view && Object.keys(snap.state.filters).length > 0}
				hrefFor={(id) => query.hrefFor(id ? (viewState(snap.def, id, SAVED) ?? emptyState()) : emptyState())}
				onSelect={(id) => query.setView(id)}
				onSave={() => {}}
				onDiscard={() => query.setView(snap.state.view ?? null)}
				onDelete={() => {}}
				currentParams={() => serialize(snap.def, { ...snap.state, view: undefined }).toString()}
				{placement}
				{sharing}
				{indicator}
			/>
		{/snippet}
	</QueryHarness>
{/snippet}

<Story
	name="Playground"
	exportName="Playground"
	argTypes={{ indicator: { control: "inline-radio", options: ["brand", "selection"], description: "The line under the active view: `brand` (default) or `selection`." } }}
	args={{ indicator: "brand" }}
>
	{#snippet template(args)}<div class="w-full max-w-284">{@render live("?ansicht=ohne-beleg", "B", "b", args.indicator)}</div>{/snippet}
</Story>
<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Stage storyId={c.id} kit={c.parameters.kit}>{#snippet specimen()}<div class="w-full max-w-284">{@render live("?ansicht=ohne-beleg")}</div>{/snippet}</Stage>
	{/snippet}
</Story>
<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Anatomy parts={c.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<!-- A stated width: Anatomy lays its specimen out shrink-to-fit, where a `w-full` container query box has no width of its own and collapsed to 0px (polish sweep). --><div class="flex w-[min(52rem,calc(100vw-4rem))] flex-col gap-6">{@render live("?ansicht=ohne-beleg")}{@render live("?ansicht=ohne-beleg&betragMin=5000")}</div>{/snippet}
		</Anatomy>
	{/snippet}
</Story>
<Story name="Tabs" exportName="Tabs">
	{#snippet template()}
		<StateGrid
			columns={1}
			frames={[
				{ id: "view", label: "A view is on" },
				{ id: "dirty", label: "Its question was edited: „geändert“" },
				{ id: "own", label: "An own view: Löschen" },
				{ id: "own-dirty", label: "An own view, edited: „Speichern“ joins the offers" },
				{ id: "adhoc", label: "Alle, with filters set by hand: „+ Als neue Ansicht“, never „geändert“" },
			]}
		>
			{#snippet frame(id)}
				{#if id === "view"}{@render live("?ansicht=ohne-beleg")}
				{:else if id === "dirty"}{@render live("?ansicht=ohne-beleg&status=offen")}
				{:else if id === "own"}{@render live("?ansicht=large-amounts&betragMin=50000")}
				{:else if id === "own-dirty"}{@render live("?ansicht=large-amounts&betragMin=20000")}
				{:else}{@render live("?belegFehlt=true")}{/if}
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>
<!-- The three placements of the same views. -->
<Story name="Placements" exportName="Placements">
	{#snippet template()}
		<StateGrid
			columns={1}
			frames={[
				{ id: "B", label: "B · tabs above the row (shipped)" },
				{ id: "A", label: "A · a menu „Ansicht ▾“" },
				{ id: "C", label: "C · views as the first chip row" },
			]}
		>
			{#snippet frame(id)}{@render live("?ansicht=ohne-beleg", id as "A" | "B" | "C")}{/snippet}
		</StateGrid>
	{/snippet}
</Story>
<!-- view-tabs B with twelve long names: the strip scrolls at every width, the
     edge fades and chevrons only where more hides, the active tab rests in
     view, and „+ Ansicht“ (or the „geändert“ bar) stays pinned outside the
     scroller. Arrow keys walk the strip and bring each tab into view. -->
<Story name="Overflow" exportName="Overflow">
	{#snippet template()}
		<StateGrid
			columns={1}
			frames={[
				{ id: "start", label: "At home: the strip starts at „Alle“, the end fades" },
				{ id: "middle", label: "A view in the middle is on: it rests in view, both edges fade" },
				{ id: "end", label: "The last view is on, edited: „geändert“ pinned beside the strip" },
			]}
		>
			{#snippet frame(id)}
				<ViewTabs
					views={[]}
					custom={LONG}
					active={id === "start" ? undefined : id === "middle" ? "long-7" : "long-12"}
					dirty={id === "end"}
					hrefFor={longHref}
					onSelect={() => {}}
					onSave={() => {}}
					onDiscard={() => {}}
					onDelete={() => {}}
					placement="B"
				/>
			{/snippet}
		</StateGrid>
	{/snippet}
</Story>
<Story
	name="Save"
	exportName="Save"
	play={async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByTestId("list-query-view-add"));
		await within(document.body).findByTestId("list-query-view-name");
	}}
>
	{#snippet template()}<div class="w-full max-w-284 pb-80">{@render live("?betragMin=5000", "B", "c")}</div>{/snippet}
</Story>
<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The views are the first thing seen, and an edited view says so before anyone saves over it."
			badWhy="An edited view saved silently on every change: the next person opening „Zu prüfen“ gets someone else's filters."
		>
			{#snippet good()}<div class="w-[32rem] max-w-full">{@render live("?ansicht=ohne-beleg&status=offen")}</div>{/snippet}
			{#snippet bad()}<p class="text-body text-ink-700">Zu prüfen (automatisch gespeichert)</p>{/snippet}
		</DoDont>
	{/snippet}
</Story>

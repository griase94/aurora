<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { fn } from "storybook/test";
	import type { KitParameters } from "../kit-parameters";
	import Stage from "../handbuch/Stage.svelte";
	import DoDont from "../handbuch/DoDont.svelte";
	import LookCompare from "../handbuch/LookCompare.svelte";
	import type { KitTheme } from "../handbuch/frame";
	import FrameDemo from "../stand-ins/FrameDemo.svelte";
	import { FIELD_BRAND, FIELD_NAV } from "../../../../../../packages/svelte/src/lib/components/ui/side-nav/demo-field-service-nav.js";
	import { PageShell } from "@aurora/svelte/page-shell";
	import QueryScreen from "../list-query/QueryScreen.svelte";
	import { ListHead, type ListHeadState } from "@aurora/svelte/list-toolbar";
	// The bar a Mitglieder selection docks: the app's (app#656: it left core).
	import BulkBar, { type BulkBarProps } from "../stand-ins/BulkBar.svelte";
	import type { Snippet } from "svelte";
	import { TOOLBAR_BUTTON, PRIMARY_COMPACT, PRIMARY_LABEL } from "../../../../../../packages/svelte/src/lib/components/ui/list-toolbar/toolbar-class.js";
	import FilterChips from "../../../../../../packages/svelte/src/lib/components/ui/FilterChips.svelte";
	import { EntityList, EntityRow, RowActionsMenu } from "@aurora/svelte/entity-row";
	import { Button } from "@aurora/svelte/button";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { IdChip } from "@aurora/svelte/id-chip";
	import { MultiselectChip } from "@aurora/svelte/multiselect-chip";
	import { Pagination } from "@aurora/svelte/pagination";
	import { DropdownMenuItem } from "@aurora/svelte/dropdown-menu";
	import { EmptyState } from "@aurora/svelte/empty-state";
	import { Callout } from "@aurora/svelte/callout";
	import { Money } from "@aurora/svelte/money-display";
	import { Checkbox } from "@aurora/svelte/checkbox";
	import { statefulPushState, pageAt } from "../fixtures/router.svelte.js";
	import { MEMBERS, OPEN_CLAIM_KIND, REGELBEITRAG_CENTS, YEAR } from "../fixtures/verein.js";
	import Plus from "@lucide/svelte/icons/plus";
	import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
	import UsersRound from "@lucide/svelte/icons/users-round";

	/**
	 * Which parts this pattern is showing. A story arg, not a component prop —
	 * the point of a Patterns page is that you can take pieces away and see what
	 * the page still is.
	 */
	interface Parts {
		lens: boolean;
		state: boolean;
		pagination: boolean;
		actions: boolean;
	}

	const ALL: Parts = { lens: true, state: true, pagination: true, actions: true };

	/**
	 * Page 1 of the Verein's 20 members, each with its own number. Three of
	 * them owe this year's Beitrag: the „Offen" lens and the state band („3 von
	 * 20") show exactly those three, and the pager stays away because they fit
	 * one page. Unfiltered, the page holds seven rows and the pager reads
	 * „1–7 von 20".
	 */
	const SEIT = [2019, 2021, 2024, 2020, 2022, 2025, 2023];
	const OFFEN = new Set(["m-02", "m-05", "m-07"]);
	const ROWS = MEMBERS.map((m, i) => ({
		...m,
		nummer: `M-${String(i + 1).padStart(4, "0")}`,
		seit: SEIT[i] ?? YEAR,
		offen: OFFEN.has(m.id),
	}));
	const PAGE_SIZE = 7;

	/** What a list page can do with the room of a very wide window. */
	const ROOMS = [
		{ value: "figures", note: "The key figures stand beside the rows; the rest stays free." },
		{ value: "record", note: "A row opens its record beside the list, where the figures stood; the rows keep their place." },
		{ value: "columns", note: "The rows become a table that shows every column." },
	] as const;
	const ULTRAWIDE = { label: "Ultra-wide, 3440 px, drawn from edge to edge", width: 3440, height: 1440, whole: true };

	const IMPORT_LINE = 'The parts: PageShell · ListHead · FilterChips · EntityRow · Pagination';

	const kit: KitParameters = {
		slug: "list-page",
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose:
			"The list page: PageShell, a ListHead with one lens, EntityRows and the pager below them — the shape every list page shares.",
		lineage: "kit-original",
		source: "apps/docs/src/lib/kit/patterns/ListPage.stories.svelte",
		anatomy: [
			{ n: 1, label: "The lane — width=\"list\", 1200 px", selector: '[data-slot="page-shell-column"]' },
			{ n: 2, label: "The head — hero, toolbar and state band in one anatomy", selector: '[data-slot="list-head-bar"]' },
			{ n: 3, label: "The lens — exactly ONE FilterChips group, the identity of the list", selector: '[data-slot="toolbar-row"]' },
			{ n: 4, label: "The list body", selector: '[data-slot="list-body"]' },
			{ n: 5, label: "The row — the whole surface is the link, the kebab is the one exception", selector: '[data-slot="entity-row"]' },
		],
		keymap: [],
		canon: [
			{ size: "Lane", classes: 'PageShell width="list" — a 75rem cap', guard: "page-frame.spec.ts" },
			{ size: "Toolbar row", classes: "h-11 md:h-10 per control", guard: "tests/unit/control-height-canon.test.ts" },
		],
		tokens: ["--card", "--hairline", "--ink-900", "--ink-500"],
		related: ["ListHead", "EntityRow", "FilterChips", "PageShell", "Pagination"],
		guards: [
			"packages/svelte/src/lib/components/ui/list-toolbar/ListHead.test.ts",
			"packages/svelte/src/lib/components/ui/list-toolbar/tiers.test.ts",
		],
		history: [
			{
				date: "2026-09-15",
				pr: "app#331",
				ruling:
					"The order hero → key figures → toolbar → list belongs to the kit: three booking lists put their toolbar between the hero and the key figures, and nothing but habit kept the other six from drifting the same way.",
				ref: "packages/svelte/src/lib/components/ui/list-toolbar/ListHead.svelte:307",
			},
			{
				date: "2026-09-15",
				ruling: "Exactly one lens per list. Two chip groups side by side are two identities for one set of rows.",
				ref: "packages/svelte/src/lib/components/ui/list-toolbar/ListHead.svelte:195-196",
			},
		],
		knownIssues: [],
	};


	const { Story } = defineMeta({
		title: "Patterns/List page",
		tags: ["status:unverified"],
		// German words throughout: the kit's own words follow them.
		globals: { locale: "de" },
		parameters: {
			auroraRouter: {
				page: pageAt("/app/mitglieder"),
				pushState: statefulPushState,
				replaceState: statefulPushState,
			},
			kit,
		},
		argTypes: {
			parts: {
				control: "object",
				description: "Which parts the page carries. Off means not rendered, not hidden.",
			},
		},
		args: { parts: ALL },
	});
</script>

{#snippet metaLine()}
	<span data-meta-fact>20 Mitglieder</span>
	<span data-meta-fact>3 offene Beiträge</span>
	<span data-meta-fact>Buchungsjahr {YEAR}</span>
{/snippet}

{#snippet primary()}
	<Button size="md" class={PRIMARY_COMPACT} onclick={fn()}>
		<Plus class="size-4 shrink-0" aria-hidden="true" />
		<span class={PRIMARY_LABEL}>Neues Mitglied</span>
	</Button>
{/snippet}

{#snippet lensAll()}
	<FilterChips
		paramName="filter"
		active=""
		ariaLabel="Beitragsstatus"
		options={[
			{ value: "", label: "Alle", count: 20 },
			{ value: "offen", label: "Offen", count: 3 },
			{ value: "bezahlt", label: "Bezahlt", count: 17 },
		]}
	/>
{/snippet}

<!-- The error frame's lens: the filters stay usable, their counts do not
     (a failed load cannot vouch for them). -->
{#snippet lensNoCounts()}
	<FilterChips
		paramName="filter"
		active=""
		ariaLabel="Beitragsstatus"
		options={[
			{ value: "", label: "Alle" },
			{ value: "offen", label: "Offen" },
			{ value: "bezahlt", label: "Bezahlt" },
		]}
	/>
{/snippet}

{#snippet lens()}
	<FilterChips
		paramName="filter"
		active="offen"
		ariaLabel="Beitragsstatus"
		options={[
			{ value: "", label: "Alle", count: 20 },
			{ value: "offen", label: "Offen", count: 3 },
			{ value: "bezahlt", label: "Bezahlt", count: 17 },
		]}
	/>
{/snippet}

{#snippet filterTrigger(placement: "row" | "bar")}
	{#if placement === "row"}
		<button type="button" class="@max-[34rem]/list:hidden {TOOLBAR_BUTTON}" onclick={fn()}>
			<SlidersHorizontal class="size-4 shrink-0" aria-hidden="true" />
			Filter
		</button>
	{:else}
		<Button variant="ghost" size="icon-toolbar" class="@min-[34rem]/list:hidden" aria-label="Filter öffnen" onclick={fn()}>
			<SlidersHorizontal class="size-5" aria-hidden="true" />
		</Button>
	{/if}
{/snippet}

{#snippet stateChips()}
	<MultiselectChip label="Beitrag" value="Offen" onRemove={fn()} />
{/snippet}

{#snippet menuItems({ close }: { close: () => void })}
	<DropdownMenuItem onSelect={fn()}>Bearbeiten</DropdownMenuItem>
	<DropdownMenuItem onSelect={close}>Erinnerung senden</DropdownMenuItem>
{/snippet}

{#snippet emptyIcon()}<UsersRound class="size-6" aria-hidden="true" />{/snippet}

<!-- Status first, amount last, as every row story orders them: the amounts
     then end on one right edge whatever the pill's width, and on a phone the
     amount stands beside the name. The amount is Money (15/600, tabular),
     never a hand-set span; an open Beitrag is an open claim, coloured by
     OPEN_CLAIM_KIND, a paid one is Einnahme
     green. -->
{#snippet trail(offen: boolean)}
	{#if offen}
		<StatusPill tone="open" dot>Offen</StatusPill>
	{:else}
		<StatusPill tone="success" dot>Bezahlt</StatusPill>
	{/if}
	<Money
		valueInCents={REGELBEITRAG_CENTS}
		kind={offen ? OPEN_CLAIM_KIND : "einnahme"}
		class="text-lead font-semibold"
	/>
{/snippet}

{#snippet body(parts: Parts)}
	{@const rows = parts.state ? ROWS.filter((r) => r.offen) : ROWS}
	<EntityList label="Mitgliederliste">
		{#each rows as member (member.id)}
			{#snippet rowMeta()}
				<IdChip value={member.nummer} />
				<span>Ordentliches Mitglied</span>
				<span>seit {member.seit}</span>
			{/snippet}
			{#snippet rowTrailing()}
				{@render trail(member.offen)}
			{/snippet}
			<!-- The kebab is named after its row, as the reference app's member row names it —
			     a bare label would read the same for every row. -->
			{#snippet rowActions()}
				<RowActionsMenu label="Aktionen für {member.vorname} {member.nachname}" items={menuItems} />
			{/snippet}
			<EntityRow
				role="listitem"
				title="{member.nachname}, {member.vorname}"
				href="/app/mitglieder/{member.id}"
				meta={rowMeta}
				trailing={rowTrailing}
				actions={parts.actions ? rowActions : undefined}
			/>
		{/each}
	</EntityList>
	{#if parts.pagination}
		<Pagination page={1} pageSize={PAGE_SIZE} total={parts.state ? rows.length : 20} onPageChange={fn()} />
	{/if}
{/snippet}

{#snippet emptyAction()}
	<Button size="md" onclick={fn()}>
		<Plus class="size-4 shrink-0" aria-hidden="true" />
		Erstes Mitglied anlegen
	</Button>
{/snippet}

{#snippet emptyBody()}
	<EmptyState title="Noch keine Mitglieder" icon={emptyIcon} headingLevel={2} action={emptyAction}>
		Leg das erste Mitglied an – Name und E-Mail reichen für den Anfang.
	</EmptyState>
{/snippet}

<!--
	Every specimen page is an <article>. In the app ListHead's <header> sits
	inside AdminShell's <main>, where it is not a banner landmark; on a canvas
	with no <main> it would be one, and two specimens side by side (States, the
	Do / Don't) made two banners with one name — axe landmark-no-duplicate-banner
	and landmark-unique, about the canvas, not the pattern. The article gives the
	header the scope the app gives it.
-->
{#snippet seite(parts: Parts, fill = false)}
	<!-- `fill`: the story IS the page, so the wash covers the viewport the way
	     the app shell's ground does; inside a Stage or the States column it is off. -->
	<article class={["bg-wash", fill && "min-h-dvh"]}>
		<PageShell width="list">
			<ListHead
				title="Mitglieder"
				meta={metaLine}
				{primary}
				lens={parts.lens ? (parts.state ? lens : lensAll) : undefined}
				filter={filterTrigger}
				search={{
					value: "",
					placeholder: "Name oder E-Mail",
					ariaLabel: "Mitglieder durchsuchen",
					testId: "member-search",
					onValueChange: fn(),
				}}
				state={parts.state
					? {
							resultCount: 3,
							totalCount: 20,
							chips: stateChips,
							summaryText: "Offen",
							onReset: fn(),
							onEdit: fn(),
						}
					: null}
			>
				{@render body(parts)}
			</ListHead>
		</PageShell>
	</article>
{/snippet}

<Story name="Playground" exportName="Playground" parameters={{ layout: "fullscreen" }}>
	{#snippet template(args)}
		{@render seite((args as { parts: Parts }).parts ?? ALL, true)}
	{/snippet}
</Story>

<!-- Compose: take a part away and see what the page still is. Off means the slot
     is not handed over at all — the page is then genuinely a page without a lens,
     not one with a hidden lens. -->
<Story name="Composition" exportName="Compose" args={{ parts: { lens: false, state: false, pagination: true, actions: false } }}>
	{#snippet template(args)}
		{@render seite((args as { parts: Parts }).parts ?? ALL)}
	{/snippet}
</Story>

<!-- One frame per state the list page can be in. Each frame is the
     same page; only the body and the state band change, so a reader sees what
     stays put (the head) and what answers (the body). -->
{#snippet frame(caption: string)}
	<p class="mb-2 px-4 text-meta text-ink-500">{caption}</p>
{/snippet}

{#snippet stateHead(body: Snippet, opts: { meta?: Snippet; lens?: Snippet; state?: ListHeadState | null; selection?: BulkBarProps | null; noPrimary?: boolean; testId: string })}
	<article class="bg-wash">
		<PageShell width="list">
			<ListHead
				title="Mitglieder"
				meta={opts.meta ?? metaLine}
				primary={opts.noPrimary ? undefined : primary}
				lens={opts.lens}
				search={{
					value: "",
					placeholder: "Name oder E-Mail",
					ariaLabel: "Mitglieder durchsuchen",
					testId: opts.testId,
					onValueChange: fn(),
				}}
				state={opts.state ?? null}
				selection={opts.selection ?? null}
				selectionBar={BulkBar}
			>
				{@render body()}
			</ListHead>
		</PageShell>
	</article>
{/snippet}

{#snippet metaEmpty()}<span data-meta-fact>Buchungsjahr {YEAR}</span>{/snippet}

{#snippet loadingBody()}
	<EntityList label="Mitgliederliste" loading />
{/snippet}

<!-- One reset per state: the state band above already carries
     „Zurücksetzen", so the EmptyState takes no `onReset` here and its copy
     points to it. A no-results body WITHOUT a state band keeps its own. -->
{#snippet noResultsBody()}
	<EmptyState
		variant="no-results"
		title="Niemand passt auf „Wimmer-Grasegger“"
		headingLevel={2}
	>
		Prüf die Schreibweise oder setz die Filter oben zurück.
	</EmptyState>
{/snippet}

{#snippet errorBody()}
	<Callout tone="critical" role="alert" title="Die Liste konnte nicht geladen werden">
		Die Verbindung ist abgebrochen. Deine Filter bleiben, wenn du es noch einmal versuchst.
		{#snippet actions()}
			<Button size="md" variant="secondary" onclick={fn()}>Noch einmal laden</Button>
		{/snippet}
	</Callout>
{/snippet}

<!-- Selection: the rows carry their checkbox, two of them ticked, so the
     frame shows what the bar's „2 ausgewählt" counts. -->
{#snippet selectionBody()}
	<EntityList label="Mitgliederliste">
		{#each ROWS as member, i (member.id)}
			{@const picked = i === 1 || i === 4}
			{#snippet rowLead()}
				<Checkbox
					checked={picked}
					label="{member.vorname} {member.nachname} auswählen"
					class="pointer-events-auto relative z-20 shrink-0"
					onchange={fn()}
				/>
			{/snippet}
			{#snippet rowMeta()}
				<IdChip value={member.nummer} />
				<span>Ordentliches Mitglied</span>
				<span>seit {member.seit}</span>
			{/snippet}
			<!-- The trail stays in selection mode: the reader ticks by the
			     status, so „Offen" has to stay in view beside the box. -->
			{#snippet rowTrailing()}
				{@render trail(member.offen)}
			{/snippet}
			<EntityRow
				role="listitem"
				title="{member.nachname}, {member.vorname}"
				href="/app/mitglieder/{member.id}"
				leading={rowLead}
				meta={rowMeta}
				trailing={rowTrailing}
				class="row-interactive"
				data-selected={picked ? "" : undefined}
			/>
		{/each}
	</EntityList>
{/snippet}

<!-- States draws ListHead without `query`: the pre-query path every route
     ships until it adopts the query layer, with its pink band reset and its
     TogglePill lens. Each caption says so, so nobody copies it beside the
     ink reset of „Search and filter“ below. -->
<Story name="States" exportName="States" asChild>
	<div class="flex flex-col gap-10">
		<div>
			{@render frame("Legacy head, retires in the next major version · Filled and filtered: the state band says 3 von 20, the pager stays away")}
			{@render seite(ALL)}
		</div>
		<div>
			{@render frame("Legacy head, retires in the next major version · Loading: seven skeleton rows at the ledger's real metrics, the head already usable")}
			{@render stateHead(loadingBody, { lens: lensAll, testId: "member-search-loading" })}
		</div>
		<div>
			{@render frame("Legacy head, retires in the next major version · Empty: no counts and no button in the head, the body says what to do and offers it once")}
			{@render stateHead(emptyBody, { meta: metaEmpty, noPrimary: true, testId: "member-search-empty" })}
		</div>
		<div>
			{@render frame("Legacy head, retires in the next major version · No results: the search found nobody; the band's one reset is a press away")}
			{@render stateHead(noResultsBody, {
				lens: lensAll,
				state: { resultCount: 0, totalCount: 20, summaryText: "„Wimmer-Grasegger“", onReset: fn(), onEdit: fn() },
				testId: "member-search-none",
			})}
		</div>
		<div>
			{@render frame("Legacy head, retires in the next major version · Error: the list failed; the head keeps no counts it cannot vouch for, the filters stay, the retry is in the message")}
			{@render stateHead(errorBody, { meta: metaEmpty, lens: lensNoCounts, testId: "member-search-error" })}
		</div>
		<!-- `transform` makes this frame the containing block of the bar's phone
		     foot (position: fixed), so in the Handbuch it docks to the bottom of
		     ITS frame instead of covering the next one; no tab bar or FAB sits
		     under a Handbuch frame, so their offsets are zero. -->
		<div style="transform: translateZ(0); --tabbar-h: 0px; --fab-overhang: 0px">
			{@render frame("Legacy head, retires in the next major version · Selection: the bulk bar replaces the toolbar row, two rows ticked, the list stays in place")}
			{@render stateHead(selectionBody, {
				lens: lensAll,
				selection: {
					count: 2,
					allOpenLabel: `Alle offenen (${YEAR})`,
					allOpenChecked: false,
					onToggleAllOpen: fn(),
					gezahltAm: `${YEAR}-06-01`,
					onPickDate: fn(),
					remindCount: 2,
					onRemind: fn(),
					commitLabel: "2 als bezahlt markieren",
					onCommit: fn(),
					onExit: fn(),
					gateText: "Wähl mindestens ein Mitglied aus.",
					pickerId: "list-page-selection-date",
				},
				testId: "member-search-selection",
			})}
		</div>
	</div>
</Story>

<!-- Search and filter: the same page on the 2,000-member Verein, asked
     through ListHead's `query` prop, inside the PageShell every list route
     uses (width="list", 1200px), so the frames never stretch at 2560/3440. -->
<Story name="Search and filter" exportName="SearchAndFilter" asChild>
	<div class="flex flex-col gap-10">
		<div>
			{@render frame("Full tier, unfiltered: views, search, three facets, the quick row; the head's meta line carries the 2.000")}
			<PageShell width="list"><QueryScreen kind="members" cap={4} searchLabel="Mitglieder durchsuchen (ungefiltert)" /></PageShell>
		</div>
		<div>
			{@render frame("Filtered: the triggers carry their values, the result line counts and sums")}
			<PageShell width="list"><QueryScreen kind="members" search="?beitrag=offen&role=f%C3%B6rdermitglied" cap={4} searchLabel="Mitglieder durchsuchen (gefiltert)" /></PageShell>
		</div>
		<div>
			{@render frame("Searched: „mueller“ finds Müller, the mark shows why")}
			<PageShell width="list"><QueryScreen kind="members" search="?q=mueller" cap={4} searchLabel="Mitglieder durchsuchen (gesucht)" /></PageShell>
		</div>
		<div>
			{@render frame("No results from a typo: the query echo says the words find nothing, and „Ohne Suche“ shows what the filter alone holds")}
			<PageShell width="list"><QueryScreen kind="members" search="?q=Anna%20Mueler&role=f%C3%B6rdermitglied" cap={4} searchLabel="Mitglieder durchsuchen (ohne Treffer)" /></PageShell>
		</div>
		<div>
			{@render frame("Ultrawide (from 2240px): the FacetRail docks beside the list in the wider rail column; below it, the row as always")}
			<PageShell width="list"><QueryScreen kind="inbox" search="?kategorie=Bewirtung" cap={4} rail searchLabel="Auslagen durchsuchen (mit Leiste)" /></PageShell>
		</div>
	</div>
</Story>

<!-- The values part only from a 140rem window, the record from 160rem: open this one at 3440 px. -->
<Story
	name="Wide window"
	exportName="WideWindow"
	parameters={{ layout: "fullscreen" }}
	argTypes={{ room: { control: "inline-radio", options: ROOMS.map((o) => o.value) }, opened: { control: "boolean", if: { arg: "room", eq: "record" } }, long: { control: "boolean" } } as never}
	args={{ room: "record", opened: true, long: false } as never}
>
	{#snippet template(args, ctx)}
		{@const a = args as unknown as { room: (typeof ROOMS)[number]["value"]; opened: boolean; long: boolean }}
		<FrameDemo
			items={FIELD_NAV}
			logo={FIELD_BRAND}
			theme={String(ctx.globals.theme)}
			keyFigures
			room={a.room}
			long={a.long}
			page={a.room === "record" && a.opened ? "record" : "list"}
		/>
	{/snippet}
</Story>

<Story name="Wide window compared" exportName="WideWindowCompared" tags={["!dev"]} parameters={{ layout: "padded" }}>
	{#snippet template(_args, ctx)}
		<LookCompare
			storyId={ctx.id.replace(/-compared$/, "")}
			arg="room"
			options={ROOMS}
			screens={[ULTRAWIDE]}
			theme={ctx.globals.theme as KitTheme}
			ask={ctx.viewMode === "docs"}
		/>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				{@render seite(ALL)}
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="One lens, counted, and the rows below it: the head says what the list shows, and the numbers say how much of it."
			badWhy="Two chip groups side by side are two identities for one set of rows — the reader has to guess which one applies right now."
		/>
	{/snippet}
</Story>

{#snippet dodontGood()}
	<article class="bg-wash">
		<PageShell width="list">
			<ListHead title="Mitglieder" meta={metaLine} lens={lens} filter={filterTrigger}>
				{@render body({ ...ALL, pagination: false, actions: false })}
			</ListHead>
		</PageShell>
	</article>
{/snippet}

{#snippet dodontBad()}
	<article class="bg-wash">
		<PageShell width="list">
			<ListHead title="Mitglieder" meta={metaLine} lens={twoLenses} filter={filterTrigger}>
				{@render body({ ...ALL, pagination: false, actions: false })}
			</ListHead>
		</PageShell>
	</article>
{/snippet}

{#snippet twoLenses()}
	<div class="flex min-w-0 flex-wrap gap-2">
		{@render lens()}
		<FilterChips
			paramName="art"
			active="ordentlich"
			ariaLabel="Mitgliedsart"
			options={[
				{ value: "ordentlich", label: "Ordentlich" },
				{ value: "foerder", label: "Fördernd" },
			]}
		/>
	</div>
{/snippet}

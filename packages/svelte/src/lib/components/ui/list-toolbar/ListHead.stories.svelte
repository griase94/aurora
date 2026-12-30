<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import type { ComponentProps } from "svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { expect, fn, userEvent, within } from "storybook/test";
	import ListHead from "./ListHead.svelte";
	// The bar the selection docks: an application's; here the docs app's stand-in.
	import BulkBar from "$kit/stand-ins/BulkBar.svelte";
	import SortButton from "./SortButton.svelte";
	import { TOOLBAR_BUTTON, PRIMARY_COMPACT, PRIMARY_LABEL } from "./toolbar-class.js";
	import type { ToolbarAction } from "./tiers.js";
	import { Button } from "../button/index.js";
	import type { Snippet } from "svelte";
	import { StatCard, StatCardStrip } from "../stat-card/index.js";
	import { EntityList, EntityRow } from "../entity-row/index.js";
	import { AppShell } from "../app-shell/index.js";
	import { Banner } from "../banner/index.js";
	import { PageHeader } from "../page-header/index.js";
	import { FIELD_BRAND, FIELD_NAV } from "../side-nav/demo-field-service-nav.js";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { StatusPill } from "../status-pill/index.js";
	import { MultiselectChip } from "../multiselect-chip/index.js";
	import { SelectionBar } from "../selection-bar/index.js";
	import { Checkbox } from "../checkbox/index.js";
	import MonthGroup from "$kit/stand-ins/MonthGroup.svelte";
	import FilterChips from "../FilterChips.svelte";
	import { formatMoney } from "../money/money.svelte";
	import { statefulPushState, pageAt } from "$kit/fixtures/router.svelte.js";
	import { MEMBERS, OPEN_CLAIM_KIND, REGELBEITRAG_CENTS, YEAR } from "$kit/fixtures/verein.js";
	import { Money } from "../money/index.js";
	import Plus from "@lucide/svelte/icons/plus";
	import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
	import Download from "@lucide/svelte/icons/download";
	import Send from "@lucide/svelte/icons/send";
	import CheckCheck from "@lucide/svelte/icons/check-check";
	import LayoutGrid from "@lucide/svelte/icons/layout-grid";
	import List from "@lucide/svelte/icons/list";

	/**
	 * Which parts the head carries. It is a STORY arg, not a component prop —
	 * `ListHead` has no `parts`; every entry here decides whether the story hands
	 * over a slot at all. Off means "not rendered", never "rendered and hidden",
	 * which is the same distinction the component makes for `state={null}` and
	 * `selection={null}`.
	 */
	interface Parts {
		kpi: boolean;
		search: boolean;
		lens: boolean;
		sort: boolean;
		actions: boolean;
		state: boolean;
		view: boolean;
	}

	/** The "Wide window" story's own arg: what the box around the head says. */
	const MEASURES = {
		wide: undefined,
		list: "var(--au-page-width-list, 75rem)",
		none: "none",
	};
	type Measure = keyof typeof MEASURES; type Place = "start" | "center";

	type Args = ComponentProps<typeof ListHead> & { parts: Parts; measure?: Measure; place?: Place };

	const ALL_PARTS: Parts = {
		kpi: true,
		search: true,
		lens: true,
		sort: true,
		actions: true,
		state: true,
		view: false,
	};

	const SORT_OPTIONS = [
		{ value: "name", label: "Name A–Z" },
		{ value: "beitritt", label: "Zuletzt beigetreten" },
		{ value: "offen", label: "Offener Betrag" },
	];

	const ACTIONS: ToolbarAction[] = [
		{ id: "members-remind", label: "Erinnern", icon: Send, count: 3, inlineFrom: "lg", onclick: fn() },
		{ id: "members-export", label: "CSV", icon: Download, inlineFrom: "xl", onclick: fn() },
		{ id: "members-select", label: "Auswählen", icon: CheckCheck, inlineFrom: "never", onclick: fn() },
	];

	const NARROW_BY = ["either", "window", "self"] as const;
	const SEARCH = {
		value: "",
		placeholder: "Name oder E-Mail",
		ariaLabel: "Mitglieder durchsuchen",
		testId: "member-search",
		onInput: fn(),
	};

	const VIEW = {
		options: [
			{ value: "liste", label: "Liste" },
			{ value: "matrix", label: "Beitrags-Matrix" },
		],
		value: "liste",
		onChange: fn(),
		ariaLabel: "Ansicht",
		glyphs: { liste: List, matrix: LayoutGrid },
		switchLabels: {
			liste: "Zur Liste wechseln",
			matrix: "Zur Beitrags-Matrix wechseln",
		},
	};

	/** The spy the Keyboard story asserts against. */
	const escapeInput = fn();

	/** Proof for the Escape row of the keymap table. */
	async function proveEscapeClears({ canvasElement }: { canvasElement: HTMLElement }) {
		const canvas = within(canvasElement);
		// The width decides which field stands: the row's input in the wide form, the
		// title bar's SearchMode below it. Both clear on Escape, so the play
		// proves whichever one a reader sees (it threw at 390 by focusing the
		// hidden row input).
		const field = [
			canvas.queryByTestId("member-search"),
			canvas.queryByTestId("list-head-search-input"),
		].find((el): el is HTMLInputElement => !!el && el.checkVisibility());
		if (!field) throw new Error("No visible search field");
		escapeInput.mockClear();
		field.focus();
		await userEvent.keyboard("{Escape}");
		await expect(escapeInput).toHaveBeenCalledWith("");
	}

	// The import line the page header block copies (`kit.importLine`).
	const IMPORT_LINE = 'import { ListHead } from "@aurora/svelte/list-toolbar";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose:
			"The one owner of a list head: hero, key figures, toolbar row and state band in one anatomy.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/list-toolbar/ListHead.svelte",
		anatomy: [
			{ n: 1, label: "Hero — h1, meta, the one primary action", selector: '[data-slot="list-head-hero"]' },
			{ n: 2, label: "Title bar — sticks in the phone form and carries the tools there", selector: '[data-slot="list-head-bar"]' },
			{ n: 3, label: "Row 1 — lens, search, filter, sort, actions", selector: '[data-slot="toolbar-row"]' },
			{ n: 4, label: "Row 2 — the state band (ListStateLine)", selector: '[data-slot="list-state"]' },
			{ n: 5, label: "The list body — rows, empty state, pagination", selector: '[data-slot="list-body"]' },
		],
		keymap: [
			{
				keys: "Escape",
				effect:
					"Leaves the search mode AND clears the term — a list that stays short without saying why is lying about itself.",
				provenBy: "Keyboard",
			},
		],
		canon: [
			{
				size: "Toolbar control",
				classes: "TOOLBAR_CONTROL — h-10 pointer-coarse:h-11 rounded-control border-field-edge bg-(--au-field-ground)",
				guard: "tests/unit/control-height-canon.test.ts",
			},
			{
				size: "Head primary",
				classes: 'Button size="md" + PRIMARY_COMPACT — a square in the phone form, with its word from there',
				guard: "tests/unit/kit-adoption-guard.test.ts",
			},
			{
				size: "Title bar in the phone form",
				classes: "h-11 — 44 px, the touch floor",
				guard: "packages/svelte/src/lib/components/ui/list-toolbar/ListHead.test.ts",
			},
			{
				size: "Width",
				classes: "--au-list-max-width — unset 105rem; a page frame lifts it",
				guard: "apps/docs/tests/kit/lists-chrome-geometry.spec.ts",
			},
		],
		tokens: ["--hairline", "--ink-900", "--ink-500", "--card", "--au-list-max-width", "--au-list-center", "--au-list-line-gap", "--au-list-quick-align", "--au-page-pad"],
		related: ["FilterChips", "SelectionBar", "StatCardStrip", "EntityRow", "PageHeader"],
		guards: [
			"packages/svelte/src/lib/components/ui/list-toolbar/ListHead.test.ts",
			"tests/unit/responsive-visibility.test.ts",
		],
		history: [
			{
				date: "2026-09-15",
				ruling:
					"ListHead replaces PageHeader + ListToolbar on every list; the order hero → KPI → tools → list belongs to the Kit, not the page.",
				ref: "packages/svelte/src/lib/components/ui/list-toolbar/ListHead.svelte:331",
			},
			{
				date: "2026-09-15",
				ruling:
					"A folded band is invisible, not merely collapsed — otherwise the tab ring runs through links 2 px tall.",
				ref: "packages/svelte/src/lib/components/ui/list-toolbar/ListHead.svelte:1297",
			},
			{
				date: "2026-09-15",
				ruling:
					"The SelectionBar stands before the state band; on a phone the band steps aside while a selection runs.",
				ref: "packages/svelte/src/lib/components/ui/list-toolbar/ListHead.svelte:1687",
			},
			{
				date: "2026-09-28",
				ruling:
					"Head and toolbar primaries move from size=cta to size=row, byte-identical to the old cta, so no head moves a pixel; cta itself became a flat 44 px for form submits.",
				ref: "packages/svelte/src/lib/components/ui/list-toolbar/toolbar-class.ts:55-57",
			},
		],
		knownIssues: [],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/ListHead",
		component: ListHead,
		render: template,
		// No "autodocs": this component has a hand-written page (ListHead.mdx) and
		// Storybook 10 refuses both — "You created a component docs page ... but
		// also tagged the CSF file with 'autodocs'" is an indexing ERROR, not a
		// warning, and it fails the whole build.
		tags: ["status:stable"],
		parameters: {
			// The two phone surfaces of this head — the sort sheet and the ⋯ sheet —
			// open by writing the router's state (SortButton.svelte:214,
			// ToolbarOverflow.svelte:82), which in the Handbuch is the story router
			// (apps/docs/src/lib/kit/fixtures/router.svelte.ts). Its own `pushState`
			// only logs the call, so without this they could be pressed and nothing
			// would happen.
			auroraRouter: {
				page: pageAt("/app/mitglieder"),
				pushState: statefulPushState, replaceState: statefulPushState, // the second closes them again
			},
			kit,
		},
		argTypes: {
			lensFrom: {
				control: "inline-radio",
				options: ["row", "own"],
				description:
					"Row 1 or a line of its own — measured, not chosen: from 1280 up the row cannot hold five counted chips beside the search: at 1440 it stands at its 1136 cap and they still spill (ListHead.svelte:204-215).",
			},
			narrowBy: { control: "inline-radio", options: ["either", "window", "self"] },
			rail: { control: "boolean" },
			sticky: { control: "boolean" },
			title: { control: "text" },
			parts: {
				control: "object",
				description:
					"Story arg, not a component prop: which slots the head is handed at all. Off means not rendered.",
			},
			// Snippets and the four config objects are composed in the template. A
			// JSON blob in the Controls panel is not a specimen.
			meta: { control: false },
			primary: { control: false },
			kpi: { control: false },
			lens: { control: false },
			filter: { control: false },
			sort: { control: false },
			children: { control: false },
			view: { control: false },
			search: { control: false },
			state: { control: false },
			selection: { control: false },
		},
		args: {
			title: "Mitglieder",
			lensFrom: "row",
			narrowBy: "either",
			rail: false,
			sticky: true,
			parts: ALL_PARTS,
		},
	});

	/** The page the shell's navigation marks as current. */
	const SHELL_URL = new URL("https://example.com/jobs/open");
	const SHELL_SELECTION = {
		count: 3,
		allOpenLabel: `Alle offenen (${YEAR})`,
		allOpenChecked: false,
		onToggleAllOpen: fn(),
		gezahltAm: "2026-09-15",
		onPickDate: fn(),
		remindCount: 2,
		onRemind: fn(),
		onExempt: fn(),
		commitLabel: "3 als bezahlt markieren",
		onCommit: fn(),
		onExit: fn(),
		gateText: "Nichts ausgewählt",
	};

	// "In bar's place": the invoices of the made-up field-service app, by month.
	const INVOICES_URL = new URL("https://example.com/invoices");
	const INVOICES = ["December 2026", "November 2026", "October 2026"].map((month, m) => ({
		month,
		rows: Array.from({ length: 12 }, (_, i) => ({
			id: 2090 - m * 12 - i,
			job: ["Boiler service", "Tap repair", "Heat pump check", "Radiator swap"][(m + i) % 4]!,
			due: `Due ${28 - i * 2} ${month}`,
			cents: 8_400 + ((i * 7 + m * 3) % 9) * 2_150,
		})),
	}));
	const INVOICE_SORT = [
		{ value: "newest", label: "Newest first" },
		{ value: "amount", label: "Amount" },
	];
	type BarPlaceArgs = { pinAt: "under-bar" | "bar"; scroll: "document" | "main"; heads: "months" | "columns"; selection: boolean; sticky: boolean; title: string; navigation: "auto" | "top"; banner: boolean; primary: "none" | "square" | "wide"; listed: boolean };
</script>

<script lang="ts">
	/** The story "In bar's place" is live: its search, its sort and its selection. */
	let invoiceTerm = $state("");
	let invoiceSort = $state("newest");
	let picking = $state(false);
	let picked = $state<number[]>([2090, 2089]);
	const allInvoices = INVOICES.flatMap((m) => m.rows.map((r) => r.id));
	const startPicking: ToolbarAction[] = [
		{ id: "invoices-select", label: "Select", icon: CheckCheck, inlineFrom: "never", onclick: () => (picking = true) },
	];
	const stopPicking = () => (picking = false);
</script>

<!-- The building blocks every story composes from. Snippets rather than wrapper
     components, so the generated Source block shows what a route really writes. -->
<!-- One element per fact: the head draws the „ · " at each fact's start, so a
     wrap on a phone never leaves a dot dangling at the line's end. -->
{#snippet metaLine()}
	<span data-meta-fact>20 Mitglieder</span>
	<span data-meta-fact>3 offene Beiträge</span>
	<span data-meta-fact>Buchungsjahr {YEAR}</span>
{/snippet}

{#snippet primaryAction()}
	<Button size="md" class={PRIMARY_COMPACT} onclick={fn()}>
		<Plus class="size-4 shrink-0" aria-hidden="true" />
		<span class={PRIMARY_LABEL}>Neues Mitglied</span>
	</Button>
{/snippet}

{#snippet kpiSummary()}
	<span class="truncate">Soll {formatMoney(138_000)}</span>
	<span class="ms-auto shrink-0 text-ink-500">3 offen</span>
{/snippet}

{#snippet kpiCards()}
	<StatCard label="Soll" value={formatMoney(138_000)} format="money" sub="Buchungsjahr {YEAR}" />
	<StatCard label="Eingegangen" value={formatMoney(117_300)} format="money" sub="17 von 20" />
	<StatCard label="Offen" value={formatMoney(20_700)} format="money" sub="3 Mitglieder" />
	<StatCard label="Quote" value="85 %" format="percent" sub="gezahlt" />
{/snippet}

{#snippet kpiStrip()}
	<StatCardStrip density="compact" label="Beitrags-Kennzahlen" collapsible summary={kpiSummary}>
		{@render kpiCards()}
	</StatCardStrip>
{/snippet}

{#snippet kpiRail()}
	<StatCardStrip orientation="rail" label="Beitrags-Kennzahlen">
		{@render kpiCards()}
	</StatCardStrip>
{/snippet}

{#snippet lensChips()}
	<FilterChips
		paramName="filter"
		active="offen"
		ariaLabel="Beitragsstatus"
		allowFive
		options={[
			{ value: "", label: "Alle", count: 20 },
			{ value: "offen", label: "Offen", count: 3 },
			{ value: "ueberfaellig", label: "Überfällig", count: 1 },
			{ value: "bezahlt", label: "Bezahlt", count: 14 },
			{ value: "befreit", label: "Befreit", count: 2 },
		]}
	/>
{/snippet}

<!-- The filter surface is rendered TWICE with different placements, and the
     caller renders exactly one carrier per placement — the contract `ListHead`
     states for `filter` (ListHead.svelte:225-234). -->
{#snippet filterTrigger(placement: "row" | "bar")}
	{#if placement === "row"}
		<button type="button" class={TOOLBAR_BUTTON} onclick={fn()}>
			<SlidersHorizontal class="size-4 shrink-0" aria-hidden="true" />
			Filter
		</button>
	{:else}
		<Button variant="ghost" size="icon-toolbar" aria-label="Filter öffnen" onclick={fn()}>
			<SlidersHorizontal class="size-5" aria-hidden="true" />
		</Button>
	{/if}
{/snippet}

{#snippet sortControl(placement: "row" | "bar")}
	<SortButton
		options={SORT_OPTIONS}
		value="name"
		onChange={fn()}
		ariaLabel="Mitglieder sortieren"
		testId="member-sort"
		{placement}
	/>
{/snippet}

{#snippet stateChips()}
	<MultiselectChip label="Mitgliedsart" value="Helfer:innen" onRemove={fn()} />
	<MultiselectChip label="Beitrag" value="Offen" onRemove={fn()} />
{/snippet}

<!-- The three rows are what „Mitgliedsart: Helfer:innen · Beitrag: Offen“
     holds, so their meta names the same Mitgliedsart (polish: they read
     „Ordentliches Mitglied“ under a Helfer:innen chip). -->
{#snippet rowMeta()}
	<span>Helfer:in</span>
	<span>seit 2024</span>
{/snippet}

<!-- The row trail every list story shares: status first, then the amount
     as Money (15/600, tabular), so the amounts end on one right edge and a
     phone stands the amount beside the name. The rows are the three the
     active „Offen" lens holds, so the amount is an open claim
     (OPEN_CLAIM_KIND). -->
{#snippet rowTrailing()}
	<StatusPill tone="open" dot>Offen</StatusPill>
	<Money valueInCents={REGELBEITRAG_CENTS} kind={OPEN_CLAIM_KIND} class="text-lead font-semibold" />
{/snippet}

{#snippet listBody()}
	<EntityList label="Mitgliederliste">
		{#each [MEMBERS[1], MEMBERS[4], MEMBERS[6]] as member (member.id)}
			<EntityRow
				role="listitem"
				title="{member.nachname}, {member.vorname}"
				href="/app/mitglieder/{member.id}"
				meta={rowMeta}
				trailing={rowTrailing}
			/>
		{/each}
	</EntityList>
{/snippet}

{#snippet longBody()}
	<EntityList label="Mitgliederliste">
		{#each Array.from({ length: 40 }, (_, i) => MEMBERS[i % MEMBERS.length]!) as member, i (i)}
			<EntityRow
				role="listitem"
				title="{member.nachname}, {member.vorname}"
				href="/app/mitglieder/{member.id}"
				meta={rowMeta}
				trailing={rowTrailing}
			/>
		{/each}
	</EntityList>
{/snippet}

{#snippet emptyBody()}
	<p class="rounded-xl border border-border bg-card p-8 text-center text-sm text-ink-500">
		Noch keine Mitglieder – leg das erste an.
	</p>
{/snippet}

{#snippet nothing()}{/snippet}

<!-- The default template. `parts` decides which slots the head is handed; the
     rest is what a route writes verbatim. -->
{#snippet template({ parts, ...rest }: Args)}
	<ListHead
		{...rest}
		meta={metaLine}
		primary={primaryAction}
		kpi={parts.kpi ? kpiStrip : undefined}
		view={parts.view ? VIEW : undefined}
		search={parts.search ? SEARCH : undefined}
		lens={parts.lens ? lensChips : undefined}
		filter={filterTrigger}
		sort={parts.sort ? sortControl : undefined}
		actions={parts.actions ? ACTIONS : []}
		state={parts.state
			? {
					resultCount: 3,
					totalCount: 20,
					chips: stateChips,
					summaryText: "Helfer:innen · Offen",
					onReset: fn(),
					onEdit: fn(),
				}
			: null}
		children={listBody}
	/>
{/snippet}

<Story name="Playground" exportName="Playground" />

<Story
	name="Composition"
	exportName="Compose"
	args={{ parts: { ...ALL_PARTS, actions: false, state: false } }}
/>

<Story name="With view switch" exportName="ViewSwitch" args={{ parts: { ...ALL_PARTS, view: true } }} />

<!--
	04 Behaviour's specimen. There is no `tv()` here: a composite's variants are
	the two enumerated props and the presence of its slots, so the matrix is built
	from those — and every row names the line of the source that decides it.
-->
<Story name="All variants" exportName="AllVariants" asChild>
	<div class="flex flex-col gap-10">
		<section>
			<p class="mb-2 text-meta font-medium text-ink-500">
				lensFrom="row" — the lens shares row 1 with the search
			</p>
			<ListHead
				title="Ausgaben"
				search={SEARCH}
				lens={lensChips}
				filter={filterTrigger}
				sort={sortControl}
				lensFrom="row"
				children={listBody}
			/>
		</section>
		<section>
			<p class="mb-2 text-meta font-medium text-ink-500">
				lensFrom="own" — a line of its own, after the action group in the DOM instead of moved by order
			</p>
			<ListHead
				title="Ausgaben"
				search={SEARCH}
				lens={lensChips}
				filter={filterTrigger}
				sort={sortControl}
				lensFrom="own"
				children={listBody}
			/>
		</section>
		<section>
			<p class="mb-2 text-meta font-medium text-ink-500">
				No tools — hasRow1 is false, the row does not exist
			</p>
			<ListHead title="Dateien" meta={metaLine} children={listBody} />
		</section>
		<section>
			<p class="mb-2 text-meta font-medium text-ink-500">
				No state band — nothing is filtered, so the row does not exist
			</p>
			<ListHead title="Projekte" search={SEARCH} filter={filterTrigger} state={null} children={listBody} />
		</section>
	</div>
</Story>

<Story name="States" exportName="States" asChild>
	<div class="flex flex-col gap-10">
		<section>
			<p class="mb-2 text-meta font-medium text-ink-500">Rest</p>
			<ListHead title="Mitglieder" meta={metaLine} search={SEARCH} lens={lensChips} children={listBody} />
		</section>
		<section>
			<p class="mb-2 text-meta font-medium text-ink-500">
				Filtered — row 2 appears, row 1 measures the same
			</p>
			<ListHead
				title="Mitglieder"
				meta={metaLine}
				search={SEARCH}
				lens={lensChips}
				state={{
					resultCount: 3,
					totalCount: 20,
					chips: stateChips,
					summaryText: "Helfer:innen · Offen",
					onReset: fn(),
					onEdit: fn(),
				}}
				children={listBody}
			/>
		</section>
		<section>
			<p class="mb-2 text-meta font-medium text-ink-500">
				Search mode — a term is active, so the field is open; meta and key figures fold away
			</p>
			<ListHead
				title="Mitglieder"
				meta={metaLine}
				kpi={kpiStrip}
				search={{ ...SEARCH, value: "huber" }}
				lens={lensChips}
				children={listBody}
			/>
		</section>
		<section>
			<p class="mb-2 text-meta font-medium text-ink-500">
				Empty — the head stays, the body says what is missing
			</p>
			<ListHead title="Mitglieder" meta={metaLine} search={SEARCH} children={emptyBody} />
		</section>
	</div>
</Story>

<!--
	The spill is a measurement, not a taste: at 1280 the chips run over by 169 px,
	and at 1440 the row stands at its 1136 cap and they still run over by 9
	(ListHead.svelte:204-215). Three fixed frames, so the reason for `lensFrom="own"`
	is visible rather than asserted.
-->
<Story name="Lens spill" exportName="LensSpill" asChild>
	<div class="flex flex-col gap-8">
		{#each [1024, 1280, 1440] as width (width)}
			<section>
				<p class="mb-2 text-meta font-medium text-ink-500">
					{width} px — row 1 with five counted chips
				</p>
				<div class="overflow-x-auto">
					<div style="width: {width}px; --au-list-max-width: none">
						<ListHead
							title="Ausgaben"
							search={SEARCH}
							lens={lensChips}
							filter={filterTrigger}
							sort={sortControl}
							children={emptyBody}
						/>
					</div>
				</div>
			</section>
		{/each}
	</div>
</Story>

<!--
	A page that owns its header (its own h1, back line, breadcrumb) leaves `title`
	out: the head renders no heading, the ⋯ menu is named "More actions" instead
	of carrying a title, and everything else lays out as on a titled head.
-->
<Story name="Own header" exportName="OwnHeader" asChild>
	<div class="flex flex-col gap-4">
		<h1 class="text-display font-semibold text-ink-900">Mitglieder</h1>
		<ListHead
			meta={metaLine}
			primary={primaryAction}
			search={SEARCH}
			lens={lensChips}
			filter={filterTrigger}
			sort={sortControl}
			actions={ACTIONS}
			sticky={false}
			children={listBody}
		/>
	</div>
</Story>

<Story name="Selection mode" exportName="SelectionMode">
	{#snippet template(args)}
	<ListHead
		title="Mitglieder"
		narrowBy={(args as { narrowBy?: "either" | "window" | "self" }).narrowBy}
		meta={metaLine}
		kpi={kpiStrip}
		search={SEARCH}
		lens={lensChips}
		state={{
			resultCount: 3,
			totalCount: 20,
			chips: stateChips,
			summaryText: "Helfer:innen · Offen",
			onReset: fn(),
		}}
		selectionBar={BulkBar}
		selection={{
			count: 3,
			allOpenLabel: `Alle offenen (${YEAR})`,
			allOpenChecked: false,
			onToggleAllOpen: fn(),
			gezahltAm: "2026-09-15",
			onPickDate: fn(),
			remindCount: 2,
			onRemind: fn(),
			onExempt: fn(),
			commitLabel: "3 als bezahlt markieren",
			onCommit: fn(),
			onExit: fn(),
			gateText: "Nichts ausgewählt",
		}}
		children={listBody}
	/>
	{/snippet}
</Story>

<!--
	The rail: the strip docks beside the list from a 2240 px WINDOW
	(`--breakpoint-rail: 2240px`, packages/tokens/src/lib/tailwind.css:141), so no
	frame of a fixed width: it could not dock the
	rail in a smaller window, where the strip stands above the list.
-->
<Story name="Rail from 2240" exportName="Rail" asChild>
	<ListHead
		title="Mitglieder"
		meta={metaLine}
		kpi={kpiRail}
		search={SEARCH}
		lens={lensChips}
		rail
		children={listBody}
	/>
</Story>

<!--
	The values of `narrowBy` over each other. What makes a head narrow: the window
	under 48rem, itself under 34rem (544 px), or `either` of the two (default). So
	`self` differs in a window under 768 px, and `window` in a narrow box of a wider one.
-->
<Story name="Own width" exportName="OwnWidth" asChild>
	<div class="flex flex-col gap-10">
		{#each [0, 400, 543, 544, 720] as width (width)}
			{#each NARROW_BY as narrowBy (narrowBy)}
				<section>
					<p class="mb-2 text-meta font-medium text-ink-500">{width ? `${width} px` : "The whole width"}, narrowBy="{narrowBy}"</p>
					<div data-testid="own-width-{narrowBy}-{width}" class="max-w-full" style:width={width ? `${width}px` : undefined}>
						<ListHead
							title="Mitglieder"
							{narrowBy}
							meta={metaLine}
							primary={primaryAction}
							kpi={kpiStrip}
							search={SEARCH}
							lens={lensChips}
							filter={filterTrigger}
							sort={sortControl}
							actions={ACTIONS}
							children={listBody}
						/>
					</div>
				</section>
			{/each}
		{/each}
	</div>
</Story>

<!-- Heads and strips inside a head of the other value: the nearest one answers. For the width spec. -->
<Story name="Nested forms" exportName="NestedForms" asChild>
	{#snippet head(narrowBy: "either" | "window" | "self", kpi: Snippet, body: Snippet)}
		<div data-testid="nested-{narrowBy}">
			<ListHead title="Mitglieder" {narrowBy} {kpi} search={SEARCH} sort={sortControl} children={body} />
		</div>
	{/snippet}
	<div class="flex flex-col gap-10">
		{#each NARROW_BY.flatMap((o) => NARROW_BY.filter((i) => i !== o).map((i) => [o, i] as const)) as [outer, inner] (outer + inner)}
			<section data-testid="outer-{outer}-{inner}">
				{#snippet strip()}<StatCardStrip narrowBy={inner} children={kpiCards} />{/snippet}
				{#snippet nestedStrip()}<StatCardStrip children={kpiCards} />{/snippet}
				{#snippet nested()}{@render head(inner, nestedStrip, listBody)}{/snippet}
				{@render head(outer, strip, nested)}
			</section>
		{/each}
	</div>
</Story>

<!--
	No page column around the head, on purpose: at 2560 or 3440 the head, its
	figures and its rows stop at the list measure by themselves. The article
	keeps the head's <header> from being the canvas's banner landmark.
-->
<Story
	name="Wide window"
	exportName="WideWindow"
	parameters={{ layout: "fullscreen" }}
	argTypes={{
		measure: {
			control: "inline-radio",
			options: ["wide", "list", "none"],
			description:
				"Story arg, not a component prop: `--au-list-max-width` on the box around the head. `wide` sets nothing, `list` is the list page's 75rem, `none` leaves the width to the page.",
		},
		place: {
			control: "inline-radio",
			options: ["center", "start"],
			description: "Story arg, not a component prop: `center` sets nothing, `start` sets `--au-list-center: 0` on the box around the head.",
		},
	}}
	args={{ measure: "wide", place: "center" }}
>
	{#snippet template(args)}
		<article
			class="min-h-dvh bg-wash px-4 py-6 sm:px-6 sm:[--au-page-pad:1.5rem]"
			style:--au-list-max-width={MEASURES[(args as { measure?: Measure }).measure ?? "wide"]}
			style:--au-list-center={(args as { place?: Place }).place === "start" ? "0" : undefined}
		>
			<ListHead
				title="Mitglieder"
				meta={metaLine}
				primary={primaryAction}
				kpi={kpiStrip}
				search={SEARCH}
				lens={lensChips}
				filter={filterTrigger}
				sort={sortControl}
				children={listBody}
			/>
		</article>
	{/snippet}
</Story>

<!-- The page scrolls under the shell's bar: on a phone the head pins below that bar, never behind it. -->
<Story
	name="In a shell"
	exportName="InShell"
	parameters={{ layout: "fullscreen" }}
	argTypes={{ scroll: { control: "inline-radio", options: ["document", "main"] }, titleInBar: { control: "inline-radio", options: ["scrolled", "never", "always", "phone"] }, selecting: { control: "boolean" }, sticky: { control: "boolean" }, way: { control: "boolean" }, narrowBy: { control: "inline-radio", options: ["either", "window", "self"] } } as never}
	args={{ scroll: "document", titleInBar: "scrolled", selecting: false, sticky: true, way: false, narrowBy: "either" } as never}
>
	{#snippet template(args)}
		{@const a = args as unknown as { scroll: "document" | "main"; titleInBar: "scrolled"; selecting: boolean; sticky: boolean; way: boolean; narrowBy: "either" | "window" | "self" }}
		<AuroraRoot brand={FIELD_BRAND}>
			<AppShell items={FIELD_NAV} bottomItems={["dashboard", "jobs", "schedule"]} url={SHELL_URL} scroll={a.scroll} titleInBar={a.titleInBar} backInBar={a.way ? "scrolled" : "never"}>
				<div class="px-4 py-6 sm:px-6 sm:[--au-page-pad:1.5rem]">
					{#if a.way}<PageHeader back={{ href: "/", label: "Dashboard" }} />{/if}
					<ListHead
						title="Mitglieder"
						meta={metaLine}
						primary={primaryAction}
						search={SEARCH}
						lens={lensChips}
						narrowBy={a.narrowBy}
						sticky={a.sticky}
						selectionBar={BulkBar}
						selection={a.selecting ? SHELL_SELECTION : null}
						children={longBody}
					/>
				</div>
			</AppShell>
		</AuroraRoot>
	{/snippet}
</Story>

{#snippet offlineBand()}<Banner tone="warn">You are offline.</Banner>{/snippet}

{#snippet newInvoice()}<Button size="icon-toolbar" aria-label="New invoice"><Plus class="size-5" aria-hidden="true" /></Button>{/snippet}
<!-- Too wide for the line: it shortens the title. -->
{#snippet wideInvoice()}<Button size="md">New invoice</Button>{/snippet}

{#snippet invoiceMeta()}
	<span data-meta-fact>36 invoices</span>
	<span data-meta-fact>4 of them open</span>
{/snippet}

{#snippet invoiceSorter(placement: "row" | "bar")}
	<SortButton
		options={INVOICE_SORT}
		value={invoiceSort}
		onValueChange={(v) => (invoiceSort = v)}
		aria-label="Sort invoices"
		testId="invoice-sort"
		{placement}
	/>
{/snippet}

{#snippet invoiceColumns()}
	<div class="flex justify-between gap-4"><!-- No data-row-head: a head on the row's grid is not shown on a phone. -->
		<span>Job</span>
		<span>Amount</span>
	</div>
{/snippet}

{#snippet invoiceRows(rows: (typeof INVOICES)[number]["rows"], selecting: boolean)}
	{#each rows as row (row.id)}
		{#snippet rowBox()}
			<Checkbox
				label="Select invoice {row.id}"
				checked={picked.includes(row.id)}
				onchange={() => (picked = picked.includes(row.id) ? picked.filter((id) => id !== row.id) : [...picked, row.id])}
			/>
		{/snippet}
		{#snippet rowFacts()}<span>Invoice {row.id}</span><span>{row.due}</span>{/snippet}
		{#snippet rowAmount()}<Money valueInCents={row.cents} class="text-lead font-semibold" />{/snippet}
		<EntityRow
			role="listitem"
			title={row.job}
			href={selecting ? undefined : `/invoices/${row.id}`}
			leading={selecting ? rowBox : undefined}
			meta={rowFacts}
			trailing={rowAmount}
		/>
	{/each}
{/snippet}

<!--
	pinAt="bar": on a phone the list's title and tools slide over the shell's bar and pin in its place.
	`heads` is a story arg: what pins right under the line, month rows or the list's column heads.
	`banner` puts the app's band above the bar, `primary` a button beside the tools, `listed` off is a page without the list.
-->
<Story
	name="In bar's place"
	exportName="InBarPlace"
	parameters={{ layout: "fullscreen" }}
	argTypes={{ pinAt: { control: "inline-radio", options: ["under-bar", "bar"] }, scroll: { control: "inline-radio", options: ["document", "main"] }, heads: { control: "inline-radio", options: ["months", "columns"] }, navigation: { control: "inline-radio", options: ["auto", "top"] }, selection: { control: "boolean" }, banner: { control: "boolean" }, primary: { control: "inline-radio", options: ["none", "square", "wide"] }, listed: { control: "boolean" } } as never}
	args={{ title: "Invoices", pinAt: "bar", scroll: "document", heads: "months", navigation: "auto", selection: false, sticky: true, banner: false, primary: "none", listed: true } as never}
>
	{#snippet template(args)}
		{@const a = args as unknown as BarPlaceArgs}
		{@const selecting = picking || a.selection}
		{@const words = invoiceTerm.trim().toLowerCase()}
		{@const months = INVOICES.map((m) => ({ ...m, rows: m.rows.filter((r) => `${r.job} ${r.id}`.toLowerCase().includes(words)) })).filter((m) => m.rows.length > 0)}
		<AuroraRoot brand={FIELD_BRAND}>
			<AppShell
				items={FIELD_NAV}
				bottomItems={a.navigation === "top" ? undefined : ["dashboard", "jobs", "schedule"]}
				navigation={a.navigation === "top" ? "top" : undefined}
				url={INVOICES_URL}
				scroll={a.scroll}
				banner={a.banner ? offlineBand : undefined}
			>
				<div class="px-4 py-6 sm:px-6">
					{#if a.listed}
					<ListHead
						title={a.title}
						pinAt={a.pinAt}
						sticky={a.sticky}
						meta={invoiceMeta}
						search={{ value: invoiceTerm, placeholder: "Job or number", "aria-label": "Search invoices", testId: "invoice-search", onValueChange: (v) => (invoiceTerm = v) }}
						sort={invoiceSorter}
						actions={startPicking}
						primary={a.primary === "none" ? undefined : a.primary === "wide" ? wideInvoice : newInvoice}
						primaryPlacement="square"
						selection={selecting
							? {
									count: picked.length,
									allOpenLabel: "All invoices",
									allOpenChecked: picked.length === allInvoices.length,
									onToggleAllOpen: () => (picked = picked.length === allInvoices.length ? [] : allInvoices),
									onExit: stopPicking,
								}
							: null}
					>
						{#if a.heads === "columns"}
							<EntityList label="Invoices" header={invoiceColumns}>
								{@render invoiceRows(months.flatMap((m) => m.rows), selecting)}
							</EntityList>
						{:else}
							<div class="flex flex-col gap-4">
								{#each months as m (m.month)}
									<MonthGroup label={m.month} subtotalCents={m.rows.reduce((sum, r) => sum + r.cents, 0)}>
										<EntityList label={m.month}>{@render invoiceRows(m.rows, selecting)}</EntityList>
									</MonthGroup>
								{/each}
							</div>
						{/if}
						{#if selecting}
							<SelectionBar placement="dock" count={picked.length} commitLabel="Send reminders" oncommit={stopPicking} onexit={stopPicking} />
						{/if}
					</ListHead>
					{:else}
						<EntityList label="Invoices">{@render invoiceRows(months.flatMap((m) => m.rows), false)}</EntityList>
					{/if}
				</div>
			</AppShell>
		</AuroraRoot>
	{/snippet}
</Story>

<!-- The same head in a box that scrolls by itself: the shell's bar is not over that box, so the head pins at its top. -->
<Story name="Scrolling box" exportName="InScrollingBox" parameters={{ layout: "fullscreen" }} asChild>
	<AuroraRoot brand={FIELD_BRAND}>
	<AppShell items={FIELD_NAV} bottomItems={["dashboard", "jobs", "schedule"]} url={SHELL_URL}>
		<div class="px-4 py-6">
			<div data-testid="scrolling-box" class="relative h-96 overflow-y-auto rounded-surface bg-wash px-4">
				<ListHead title="Mitglieder" meta={metaLine} search={SEARCH} lens={lensChips} children={longBody} />
			</div>
		</div>
	</AppShell>
	</AuroraRoot>
</Story>

<!--
	Escape leaves the search mode AND clears the term (SearchMode.svelte:80-85).
	The field is in the DOM at every width once a term is active — `searchOpen` is
	`searchRequested || search.value !== ''` (ListHead.svelte:707) — so the proof
	does not depend on the frame being a phone.
-->
<Story name="Keyboard" exportName="Keyboard" play={proveEscapeClears} asChild>
	<ListHead
		title="Mitglieder"
		meta={metaLine}
		search={{ ...SEARCH, value: "huber", onInput: escapeInput }}
		lens={lensChips}
		children={listBody}
	/>
</Story>

<!--
	The chapter blocks. `!dev` keeps them out of the sidebar; the MDX page pulls
	them in with <Canvas of={…}>. They stay in index.json so the axe check still
	sees them.
-->

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<ListHead
					title="Mitglieder"
					meta={metaLine}
					primary={primaryAction}
					kpi={kpiStrip}
					search={SEARCH}
					lens={lensChips}
					filter={filterTrigger}
					sort={sortControl}
					actions={ACTIONS}
					state={{
						resultCount: 3,
						totalCount: 20,
						chips: stateChips,
						summaryText: "Helfer:innen · Offen",
						onReset: fn(),
						onEdit: fn(),
					}}
					children={listBody}
				/>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy}>
			{#snippet specimen()}
				<ListHead
					title="Mitglieder"
					meta={metaLine}
					primary={primaryAction}
					search={SEARCH}
					lens={lensChips}
					filter={filterTrigger}
					sort={sortControl}
					actions={ACTIONS}
					state={{
						resultCount: 3,
						totalCount: 20,
						chips: stateChips,
						summaryText: "Helfer:innen · Offen",
						onReset: fn(),
						onEdit: fn(),
					}}
					children={listBody}
				/>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="One lens, counted, and the one primary action on the title line: the head says what the list shows and what you can do with it."
			badWhy="Tools over an empty body promise rows that do not exist — the reader looks for the filter to blame and finds none."
		/>
	{/snippet}
</Story>

<!-- Each side in its own <section>, as in All variants: two bare ListHeads
     would put two banner <header>s on one canvas. -->
{#snippet dodontGood()}
	<section>
		<ListHead
			title="Rechnungen"
			meta={metaLine}
			primary={primaryAction}
			search={SEARCH}
			lens={lensChips}
			children={listBody}
		/>
	</section>
{/snippet}

{#snippet dodontBad()}
	<section>
		<ListHead title="Rechnungen" search={SEARCH} filter={filterTrigger} children={nothing} />
	</section>
{/snippet}

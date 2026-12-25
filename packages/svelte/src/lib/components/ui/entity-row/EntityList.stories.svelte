<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import EntityList from "./EntityList.svelte";
	import EntityRow from "./EntityRow.svelte";
	import { StatusPill } from "../status-pill/index.js";
	import { Money } from "../money/index.js";
	import { IdChip } from "../id-chip/index.js";
	import { EmptyState } from "../empty-state/index.js";
	import { Button } from "../button/index.js";
	import { fn } from "storybook/test";
	import { MEMBERS, OPEN_CLAIM_KIND } from "$kit/fixtures/verein.js";
	import UsersRound from "@lucide/svelte/icons/users-round";
	import Plus from "@lucide/svelte/icons/plus";

	// The import line the page header block copies (`kit.importLine`).
	const IMPORT_LINE = 'import { EntityList } from "@aurora/svelte/entity-row";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "gap",
		purpose: "The stack the four entity lists could not agree on — now with one spacing.",
		source: "packages/svelte/src/lib/components/ui/entity-row/EntityList.svelte",
		lineage: "kit-original",
		anatomy: [
			{ n: 1, label: "The list — role=list with a name a screen reader can read out", selector: '[data-slot="entity-list"]' },
		],
		keymap: [],
		canon: [
			{ size: "ledger (default)", classes: "CARD_SURFACE (rounded-surface, shadow-elev-1) + overflow-clip; rows draw the hairline from their text column", guard: "packages/svelte/src/lib/components/ui/entity-row/EntityList.test.ts" },
			{ size: "cards", classes: "flex flex-col gap-2 — fewer than five heterogeneous items", guard: "packages/svelte/src/lib/components/ui/entity-row/EntityList.test.ts" },
		],
		tokens: ["--card", "--hairline", "--elev-1", "--au-list-max-width"],
		related: ["EntityRow", "ListHead", "EmptyState"],
		guards: ["packages/svelte/src/lib/components/ui/entity-row/EntityList.test.ts", "tests/unit/karten-kanon.test.ts"],
		history: [
			{
				date: "2026-10-26",
				ruling:
					"Ledger by default: one surface, hairlines inset to the text column, rows take the list's variant through context, an optional sticky column header and a loading state with Skeleton rows.",
				ref: "packages/svelte/src/lib/components/ui/entity-row/EntityList.svelte",
			},
			{
				date: "2026-09-15",
				ruling:
					"Three spacings for the same stack meant the gap between two rows depended on which screen you happened to be on.",
				ref: "packages/svelte/src/lib/components/ui/entity-row/EntityList.svelte",
			},
		],
		knownIssues: [
			{
				date: "2026-09-15",
				what: "The pairing does not enforce itself: the list writes role=\"list\", the row writes no role=\"listitem\", and whoever puts the two together the obvious way gets axe aria-required-children as critical — measured on this Handbook's own Playground before it was corrected. Every caller in the app passes the attribute; no guard checks it.",
				where: "packages/svelte/src/lib/components/ui/entity-row/EntityList.svelte",
			},
		],
	};

	/** One status per row: a real Beitragsjahr is a mix, not five green pills. */
	const STATUS = [
		{ tone: "success", label: "Bezahlt", cents: 6_900 },
		{ tone: "open", label: "Offen", cents: 6_900 },
		{ tone: "neutral", label: "Entwurf", cents: 3_450 },
		{ tone: "info", label: "Korrektur", cents: 4_800 },
		{ tone: "success", label: "Bezahlt", cents: 12_000 },
	] as const;

	/** Three ways the same rows stand on a wide page ("Wide columns"). */
	type WideColumns = "line" | "status" | "facts";
	const WIDE_KNOB = { columns: { control: "inline-radio", options: ["line", "status", "facts"] } };

	/** An expense: `date` is missing in one row, `project` in some; one has a `flag`. */
	interface WideRow {
		title: string;
		number: string;
		date?: string;
		project?: string;
		flag?: string;
		status: string;
		tone: "success" | "open" | "critical" | "neutral";
		cents: number;
	}
	const WIDE_ROWS: WideRow[] = [
		{ title: "Garden tools", number: "A-014", date: "12.06.2026", project: "Community garden", status: "Paid", tone: "success", cents: 4_860 },
		{ title: "Stage, lights and sound for the summer party", number: "A-015", date: "14.06.2026", project: "Summer party", status: "Waiting for approval", tone: "open", cents: 1_248_000 },
		{ title: "Postage", number: "A-016", date: "15.06.2026", status: "Paid", tone: "success", cents: 1_250 },
		{ title: "Train tickets to the regional meeting", number: "A-1017", project: "Youth exchange", status: "Draft", tone: "neutral", cents: 23_940 },
		{ title: "Printing the programme", number: "A-1018", date: "21.06.2026", project: "Summer party", flag: "No receipt", status: "Overdue", tone: "critical", cents: 86_500 },
		{ title: "Roof repair at the clubhouse, first instalment", number: "A-1019", date: "02.07.2026", project: "Clubhouse renovation 2026", status: "Waiting for approval", tone: "open", cents: 12_548_000 },
		{ title: "Paint", number: "A-1020", date: "03.07.2026", project: "Clubhouse renovation 2026", status: "Paid", tone: "success", cents: 7_425 },
		{ title: "Hall hire for the autumn concert", number: "A-1021", date: "11.07.2026", status: "Open", tone: "open", cents: 320_000 },
		{ title: "Workshop materials", number: "A-1022", date: "18.07.2026", project: "Youth exchange", status: "Paid", tone: "success", cents: 15_380 },
	];

	const { Story } = defineMeta({
		title: "Components/Data display/EntityList",
		component: EntityList,
		tags: ["status:gap"],
		parameters: {
			kit,
		},
		argTypes: {
			variant: { control: "inline-radio", options: ["cards", "ledger"] },
			label: { control: "text" },
			children: { control: false },
		},
		args: { label: "Mitgliederliste", variant: "ledger" },
	});
</script>

{#snippet cardRows()}
	{#each MEMBERS.slice(0, 4) as member, i (member.id)}
		{@const status = STATUS[i]!}
		<EntityRow role="listitem" title="{member.nachname}, {member.vorname}" href="/app/mitglieder/{member.id}">
			<!-- Facts only; the row draws the „ · " between them. -->
			{#snippet meta()}
				<IdChip value="M-000{i + 1}" />
				<span>{i === 2 ? "Fördermitglied" : "Ordentliches Mitglied"}</span>
				<span>seit {2019 + i}</span>
			{/snippet}
			<!-- Status, then the amount from Money: one order in every story. -->
			{#snippet trailing()}
				<!-- No widths: the list gives status and amount their columns. -->
				<StatusPill tone={status.tone} dot>{status.label}</StatusPill>
				<Money valueInCents={status.cents} kind={status.tone === "success" ? "einnahme" : OPEN_CLAIM_KIND} class="text-lead font-semibold" />
			{/snippet}
		</EntityRow>
	{/each}
{/snippet}

<!-- The ledger mirrors InvoiceListRow: the customer is the title, the number
     chip and the Bezeichnung are the meta, one dot between them like every
     other fact; the Bezeichnung shortens in the band and wraps on a phone row. -->
{#snippet ledgerRows()}
	{#each MEMBERS.slice(0, 5) as member, i (member.id)}
		{@const status = STATUS[i]!}
		<EntityRow
			role="listitem"
			title="{member.vorname} {member.nachname}"
			href="/app/rechnungen/{member.id}"
			ariaLabel="RE-2026-0{member.id.slice(-2)} öffnen"
			variant="flush"
		>
			{#snippet meta()}
				<IdChip value="RE-2026-0{member.id.slice(-2)}" />
				<span class="truncate">{i === 3 ? "Kursgebühr Hochbeet" : "Mitgliedsbeitrag 2026"}</span>
			{/snippet}
			{#snippet trailing()}
				<!-- Widths of its own, for the column head below that names the same
				     ones: a minimum the app sets keeps working. -->
				<StatusPill tone={status.tone} dot class="min-w-[5.75rem] justify-center">{status.label}</StatusPill>
				<Money valueInCents={status.cents} kind={status.tone === "success" ? "einnahme" : OPEN_CLAIM_KIND} class="min-w-20 text-right text-lead font-semibold" />
			{/snippet}
		</EntityRow>
	{/each}
{/snippet}

<Story name="Playground" exportName="Playground" args={{ children: cardRows }} />

<Story name="All variants" exportName="AllVariants" asChild>
	<!-- PageShell's list width, so a row reads at the measure the app gives it -->
	<div class="flex max-w-[1200px] flex-col gap-8">
		<div>
			<h3 class="text-ink-700 mt-0 mb-3 text-sm font-semibold">Ledger (default): one surface, the amounts on one edge</h3>
			<EntityList label="Rechnungsliste" children={ledgerRows} />
		</div>
		<div>
			<h3 class="text-ink-700 mt-0 mb-3 text-sm font-semibold">Cards (opt-in): fewer than five items of different kinds</h3>
			<EntityList label="Mitgliederliste" variant="cards" children={cardRows} />
		</div>
	</div>
</Story>

<!-- The optional column header stands on the rows' own grid (data-row-head),
     so a head cannot drift from its column. It is sticky inside the page's
     scroller and pins BELOW a sticky list head: on a phone ListHead's bar
     sticks at the top and publishes --list-head-h, which the header reads (the
     bar here stands in for it, 56px). -->
{#snippet columnHead()}
	<div data-slot="entity-row-grid" data-row-head>
		<span data-slot="entity-row-title">Kund:in</span>
		<span data-slot="entity-row-meta"><span>Rechnung</span></span>
		<span data-slot="entity-row-trail" class="flex items-center gap-3">
			<span class="min-w-[5.75rem] text-center">Status</span>
			<span class="min-w-20 text-right">Betrag</span>
		</span>
		<span data-slot="entity-row-act"><span class="w-11 md:w-10"></span></span>
	</div>
{/snippet}

<Story name="Column header" exportName="ColumnHeader" asChild>
	<div
		class="relative h-[26rem] max-w-[1200px] overflow-y-auto rounded-surface bg-wash [--list-head-h:3.5rem]"
		data-testid="entity-list-header-scroller"
	>
		<div class="sticky top-0 z-30 flex h-14 items-center border-b border-hairline bg-card px-4 text-lead font-semibold text-ink-900">
			Rechnungen (the list head's sticky bar)
		</div>
		<div class="p-4">
			<EntityList label="Rechnungsliste" header={columnHead}>
				{@render ledgerRows()}
				{@render ledgerRows()}
			</EntityList>
		</div>
	</div>
</Story>

<!-- The same rows three ways, by the arg `columns`: `line` keeps the facts in a
     line and the trail as the app lays it out (a marked column turns the list's
     own columns off), `status` is the default (status and amount are columns),
     `facts` adds a column per fact. The names on date and project keep a row
     without a date from moving its project; the flag stands in the last column. -->
<Story name="Wide columns" exportName="WideColumns" argTypes={WIDE_KNOB as never} args={{ label: "Expenses", columns: "facts" } as never}>
	{#snippet template(args)}
		{@const columns = (args as unknown as { columns: WideColumns }).columns}
		{#key columns}
			<EntityList label="Expenses" facts={columns === "facts" ? "columns" : "line"} data-testid="wide-columns">
				{#each WIDE_ROWS as row (row.number)}
					{#snippet wideFacts()}
						<IdChip value={row.number} />
						{#if row.date}<span class="tabular-nums" data-row-fact="date">{row.date}</span>{/if}
						{#if row.project}<span data-row-fact="project">{row.project}</span>{/if}
						{#if row.flag}<StatusPill tone="critical" dot data-row-fact-end>{row.flag}</StatusPill>{/if}
					{/snippet}
					{#snippet wideTrail()}
						<StatusPill tone={row.tone} dot>{row.status}</StatusPill>
						<Money valueInCents={row.cents} class="text-lead font-semibold" data-row-col={columns === "line" ? "amount" : undefined} />
					{/snippet}
					<EntityRow role="listitem" title={row.title} href="/app/expenses" meta={wideFacts} trailing={wideTrail} />
				{/each}
			</EntityList>
		{/key}
	{/snippet}
</Story>

<Story name="States" exportName="States" asChild>
	<!-- PageShell's list width, so a row reads at the measure the app gives it -->
	<div class="flex max-w-[1200px] flex-col gap-8">
		<div>
			<h3 class="text-ink-700 mt-0 mb-3 text-sm font-semibold">Filled</h3>
			<EntityList label="Mitgliederliste" children={cardRows} />
		</div>
		<div>
			<h3 class="text-ink-700 mt-0 mb-3 text-sm font-semibold">Archived: present, quiet, still operable</h3>
			<EntityList label="Archivierte Mitglieder" children={archivedRow} />
		</div>
		<div>
			<h3 class="text-ink-700 mt-0 mb-3 text-sm font-semibold">Loading: Skeleton rows at the ledger's real metrics, with its hairlines</h3>
			<EntityList label="Mitgliederliste" loading loadingRows={4} />
		</div>
		<div>
			<h3 class="text-ink-700 mt-0 mb-3 text-sm font-semibold">Empty: no list at all, the empty state takes its place</h3>
			<!-- As CustomerList does: {#if empty} EmptyState {:else} EntityList. A
			     paragraph INSIDE role="list" is a list without items, which axe
			     reports as aria-required-children (critical). -->
			{@render leer()}
		</div>
		<div>
			<h3 class="text-ink-700 mt-0 mb-3 text-sm font-semibold">No results: a filter or a search left nothing; the reset is one press away</h3>
			<EmptyState variant="no-results" title="Niemand passt auf „Wimmer-Grasegger“" headingLevel={4} onReset={fn()}>
				Prüf die Schreibweise oder setz die Filter zurück.
			</EmptyState>
		</div>
	</div>
</Story>

{#snippet archivedRow()}
	<EntityRow role="listitem" title="Reindl, Tobias" href="/app/mitglieder/m-06" muted>
		{#snippet meta()}
			<span>Ausgetreten</span>
			<span class="tabular-nums">2025</span>
		{/snippet}
	</EntityRow>
{/snippet}

{#snippet leerIcon()}<UsersRound class="size-6" aria-hidden="true" />{/snippet}

{#snippet leerAction()}
	<Button size="cta" onclick={fn()}>
		<Plus class="size-4 shrink-0" aria-hidden="true" />
		Erstes Mitglied anlegen
	</Button>
{/snippet}

{#snippet leer()}
	<EmptyState title="Noch keine Mitglieder" icon={leerIcon} headingLevel={4} action={leerAction}>
		Leg das erste Mitglied an – Name und E-Mail reichen für den Anfang.
	</EmptyState>
{/snippet}

<!--
	The chapter blocks. `!dev` keeps them out of the sidebar; the MDX page pulls
	them in with <Canvas of={…}>. They stay in index.json so the axe check
	still sees them.
-->

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<EntityList label="Mitgliederliste" children={cardRows} />
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy}>
			{#snippet specimen()}
				<EntityList label="Mitgliederliste" children={cardRows} />
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="A list of one kind is a ledger: one edge outside, hairlines between, the amounts on one right edge, so a year of invoices reads as a Kassenbuch."
			badWhy="Invoices as cards: every row brings its own frame and shadow, the eye counts boxes instead of amounts, and a phone shows half as many rows."
		/>
	{/snippet}
</Story>

{#snippet dodontGood()}
	<EntityList label="Rechnungsliste" variant="ledger" children={ledgerRows} />
{/snippet}

{#snippet dodontBad()}
	<EntityList label="Rechnungsliste" variant="cards" children={ledgerRows} />
{/snippet}

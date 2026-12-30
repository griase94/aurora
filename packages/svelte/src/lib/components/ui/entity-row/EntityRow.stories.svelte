<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { fn } from "storybook/test";
	import EntityRow from "./EntityRow.svelte";
	import EntityList from "./EntityList.svelte";
	import RowActionsMenu from "./RowActionsMenu.svelte";
	import { DropdownMenuItem } from "../dropdown-menu/index.js";
	import { StatusPill } from "../status-pill/index.js";
	import { LEDGER_PILL } from "../list-status-track.js";
	import { IdChip } from "../id-chip/index.js";
	import { Money } from "../money/index.js";
	import { MEMBERS, OPEN_CLAIM_KIND } from "$kit/fixtures/verein.js";

	// The import line the page header block copies (`kit.importLine`).
	const IMPORT_LINE = 'import { EntityRow } from "@aurora/svelte/entity-row";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "gap",
		purpose:
			"The one row for things with actions: the whole row is the link, the kebab is the one exception, and the chevron says so before the pointer arrives.",
		source: "packages/svelte/src/lib/components/ui/entity-row/EntityRow.svelte",
		lineage: "kit-original",
		anatomy: [
			{ n: 1, label: "The row — group, relative; card with its own edge, or flush inside the ledger", selector: '[data-slot="entity-row"]' },
			{ n: 2, label: "The stretched link — the whole row is one target, under the row's own controls", selector: '[data-slot="entity-row-link"]' },
			{ n: 3, label: "The chevron — rests quiet, nudges on hover or focus; hover promises nothing on touch", selector: '[data-slot="entity-row-chevron"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Reaches the row link first, then the kebab — exactly two stops per row.", provenBy: "States" },
		],
		canon: [
			{ size: "Row", classes: "px-(--card-pad) py-3 gap-3 sm:gap-4 (16px inset on a phone, 24px from sm)", guard: "unpinned — entity-row.test.ts checks the card edge, the link and the slots, not the padding" },
			{ size: "Title", classes: "text-lead font-medium, wraps (truncate opt-in)", guard: "packages/svelte/src/lib/components/ui/entity-row/entity-row.test.ts" },
		],
		tokens: [
			"--card",
			"--elev-1",
			"--elev-2",
			"--ring",
			"--ink-900",
			"--ink-500",
			"--ink-300",
			"--primary-text",
			"--au-row-air",
			"--au-row-trail-shift",
			"--au-row-arrow-out",
		],
		related: ["EntityList", "RowActionsMenu", "StatusPill", "IdChip", "ListHead"],
		guards: ["packages/svelte/src/lib/components/ui/entity-row/entity-row.test.ts", "tests/unit/karten-kanon.test.ts"],
		history: [
			{
				date: "2026-12-24",
				ruling:
					"On a phone, a list may give the status one place in every row: before the first fact, at the name's edge (phoneLayout status-first, offered). compact stays the default.",
				ref: "packages/svelte/src/lib/styles/row-phone.css",
			},
			{
				date: "2026-12-23",
				ruling:
					"On a phone, the amount stands beside the name and the status at the end of the meta's last line (phoneLayout compact, the default); a line of their own under the meta is the named alternative (regular).",
				ref: "packages/svelte/src/lib/styles/row-phone.css",
			},
			{
				date: "2026-10-26",
				ruling:
					"A container-query row: below 30rem the name has its own line and wraps, from 30rem one band with the money column on the right. Names wrap by default (truncate is opt-in), meta stays one line and gives way tail first, muted rows step to ink-500 instead of fading, one hover cue.",
				ref: "packages/svelte/src/lib/components/ui/entity-row/EntityRow.svelte",
			},
			{
				date: "2026-09-15",
				ruling:
					"The Aurora generation wins because it answers „where do I click“: the whole row is the link, the kebab is the one exception, the chevron shows without hover.",
				ref: "packages/svelte/src/lib/components/ui/entity-row/EntityRow.svelte",
			},
			{
				date: "2026-09-15",
				ruling:
					"The title is text, not a snippet — only then can the primitive keep its truncation contract (whoever truncates sets title) at all.",
				ref: "packages/svelte/src/lib/components/ui/entity-row/EntityRow.svelte",
			},
			{
				date: "2026-09-29",
				ruling:
					"trailingClass is merged onto the trailing wrapper: a self-start there lines the member Auslagen panel's stacked amount-over-status cluster up with the title's first line, which a class inside the trailing snippet cannot do.",
				ref: "packages/svelte/src/lib/components/ui/entity-row/EntityRow.svelte",
			},
		],
		knownIssues: [
			{
				date: "2026-09-15",
				what: "The row does NOT write role=\"listitem\" itself — the caller must pass it as soon as the row stands in an EntityList. That is on purpose (a row also appears outside a list), but it fails silently: without the attribute axe reports aria-required-children as critical.",
				where: "packages/svelte/src/lib/components/ui/entity-row/EntityRow.svelte:116",
			},
		],
	};

	/** A row of the "Phone, real lengths" story. */
	interface RealRow {
		title: string;
		facts: string[];
		status?: string;
		tone?: "critical" | "success" | "open";
		cents: number;
		menu?: boolean;
	}
	/** The rows of "Phone, status first". */
	const STATUS_ROWS: (RealRow & { pair?: string; plain?: boolean })[] = [
		{ title: "Paint and brushes", facts: ["12 October", "Purchase", "Workshop", "Miriam Albright"], status: "Paid", tone: "success", cents: 4_860 },
		{ title: "Hall hire", facts: ["14 October", "Rent", "Events", "Jordan Example"], status: "Open", tone: "open", cents: 128_000 },
		{ title: "Printing the programme for the summer party", facts: ["15 October", "Print", "Events", "Ada Brook"], status: "Waiting for approval", tone: "open", cents: 327_640 },
		{ title: "Sound desk repair", facts: ["16 October", "Repair", "Events", "Ben Ito"], status: "Rejected", tone: "critical", cents: 95_000 },
		{ title: "Office software", facts: ["18 October", "Software and licences", "Non-profit work", "Association"], status: "Paid", tone: "success", cents: 1_250 },
		{ title: "Membership fee", facts: ["19 October", "Fees", "Commercial activity", "Cleo Marsh"], status: "Overdue by 171 days", tone: "critical", cents: 12_000 },
		{ title: "Watercolour course", facts: ["P-2026-001", "All year", "20 bookings"], pair: "In €2,418 · Out €4,077", status: "Settled", tone: "neutral", cents: 165_900, plain: true },
	];

	/** A ledger: what is settled wears no pill, what waits for someone does. */
	const LEDGER_ROWS: { title: string; facts: string[]; status: string; tone: "neutral" | "warn" | "critical"; mark?: "open" | "success"; cents: number }[] = [
		{ title: "Paint and brushes", facts: ["12 October", "Purchase"], status: "Approved", tone: "neutral", mark: "open", cents: 4_860 },
		{ title: "Hall hire", facts: ["14 October", "Rent", "Events", "Jordan Example"], status: "To review", tone: "warn", cents: 128_000 },
		{ title: "Sound desk repair", facts: ["16 October", "Repair", "Events", "Ben Ito"], status: "Reimbursed", tone: "neutral", mark: "success", cents: 95_000 },
		{ title: "Printing the programme for the summer party", facts: ["17 October", "Print"], status: "Rejected", tone: "critical", cents: 327_640 },
		{ title: "Office software", facts: ["18 October", "Software"], status: "Imported", tone: "neutral", cents: 1_250 },
	];

	const { Story } = defineMeta({
		title: "Components/Data display/EntityRow",
		component: EntityRow,
		tags: ["status:gap"],
		parameters: {
			kit,
		},
		argTypes: {
			variant: { control: "inline-radio", options: ["card", "flush"] },
			muted: { control: "boolean" },
			truncate: { control: "boolean" },
			phoneLayout: { control: "inline-radio", options: ["compact", "status-first", "regular"] },
			trailingKind: { control: "inline-radio", options: ["amount", "standing"] },
			chevron: { control: "boolean" },
			trailingClass: { control: "text" },
			title: { control: "text" },
			href: { control: "text" },
			ariaLabel: { control: "text" },
			meta: { control: false },
			leading: { control: false },
			trailing: { control: false },
			actions: { control: false },
			titleExtra: { control: false },
		},
		args: {
			title: "Huber, Anna",
			href: "/app/mitglieder/m-01",
			muted: false,
			truncate: false,
		},
	});
</script>

<!-- Facts as separate elements, most important first, no separators: the
     row draws the „ · " and lets the tail step off on a narrow row. -->
{#snippet meta()}
	<IdChip value="M-0001" />
	<span>Ordentliches Mitglied</span>
	<span>seit 2024</span>
{/snippet}

{#snippet memberMeta(nummer: string, seit: number)}
	<IdChip value={nummer} />
	<span>Ordentliches Mitglied</span>
	<span>seit {seit}</span>
{/snippet}

{#snippet invoiceMeta(nummer: string, datum: string)}
	<IdChip value={nummer} />
	<span class="tabular-nums">fällig {datum}</span>
	<span>Standmiete Sommerfest</span>
{/snippet}

<!-- Status first, then the amount from Money (15/600 tabular, the role's
     ink): every row story orders them the same way. -->
{#snippet trailing()}
	<StatusPill tone="success" dot>Bezahlt</StatusPill>
	<Money valueInCents={6_900} kind="einnahme" class="text-lead font-semibold" />
{/snippet}

{#snippet trailingOffen()}
	<StatusPill tone="open" dot>Offen</StatusPill>
	<Money valueInCents={6_900} kind={OPEN_CLAIM_KIND} class="text-lead font-semibold" />
{/snippet}

{#snippet leading()}
	<span
		class="grid size-9 place-items-center rounded-full text-xs font-semibold text-primary-foreground [background-image:var(--gradient-brand-strong)]"
		aria-hidden="true">AH</span
	>
{/snippet}

{#snippet titleExtra()}
	<StatusPill tone="neutral" dot>archiviert</StatusPill>
{/snippet}

{#snippet actions()}
	<RowActionsMenu label="Aktionen für Anna Huber" items={menuItems} />
{/snippet}

{#snippet menuItems({ close }: { close: () => void })}
	<DropdownMenuItem onSelect={fn()}>Bearbeiten</DropdownMenuItem>
	<DropdownMenuItem onSelect={fn()}>Beitrag buchen</DropdownMenuItem>
	<DropdownMenuItem onSelect={close}>Erinnerung senden</DropdownMenuItem>
{/snippet}

<Story name="Playground" exportName="Playground" args={{ meta, trailing, leading, actions }} />

<!-- Both variants exist on purpose: a list of 8 entities reads as objects, a
     list of 60 invoices reads as a ledger. What must not exist is a third
     dialect per list (EntityRow.svelte, the variant note). -->
<Story name="All variants" exportName="AllVariants" asChild>
	<div class="flex flex-col gap-8">
		<div>
			<p class="mb-2 text-meta font-medium text-ink-500">
				In an EntityList (ledger by default): flush rows, one card, hairlines from the text column
			</p>
			<EntityList label="Mitgliederliste">
				{#each MEMBERS.slice(0, 3) as member, i (member.id)}
					<!-- Each kebab names its own row (RowActionsMenu, 07). -->
					{#snippet memberActions()}
						<RowActionsMenu label="Aktionen für {member.vorname} {member.nachname}" items={menuItems} />
					{/snippet}
					{#snippet rowMeta()}{@render memberMeta(`M-000${i + 1}`, 2021 + i)}{/snippet}
					<EntityRow
						role="listitem"
						title="{member.nachname}, {member.vorname}"
						href="/app/mitglieder/{member.id}"
						meta={rowMeta}
						{trailing}
						actions={memberActions}
					/>
				{/each}
			</EntityList>
		</div>
		<div>
			<p class="mb-2 text-meta font-medium text-ink-500">
				In EntityList variant="cards": each row its own card (fewer than five mixed items)
			</p>
			<EntityList label="Rechnungsliste" variant="cards">
				{#each MEMBERS.slice(0, 3) as member, i (member.id)}
					{#snippet rowMeta()}{@render invoiceMeta(`R-2026-00${i + 1}`, `${12 + i * 7}.07.2026`)}{/snippet}
					<EntityRow
						role="listitem"
						title="Rechnung an {member.vorname} {member.nachname}"
						href="/app/rechnungen/{member.id}"
						meta={rowMeta}
						trailing={i === 0 ? trailing : trailingOffen}
					/>
				{/each}
			</EntityList>
		</div>
	</div>
</Story>

<!-- Real phone widths on every screen: the row follows its own width. The
     rows go through what the compact layout meets: a short row, a long
     name, long facts beside a long status, one part, no meta, a pill beside
     the name, and the tightest row: a tile, a kebab and a long status. -->
{#snippet phoneRows()}
	{#snippet tile()}
		<span class="grid size-9 place-items-center rounded-control bg-canvas text-meta text-ink-500" aria-hidden="true">A</span>
	{/snippet}
	{#snippet shortFacts()}
		<IdChip value="A-014" />
		<span>12.06.2026</span>
	{/snippet}
	{#snippet longFacts()}
		<IdChip value="A-015" />
		<span>12.06.2026</span>
		<span>Workshop materials</span>
		<span>Paid by Jordan Example</span>
	{/snippet}
	{#snippet paid()}
		<StatusPill tone="success" dot>Paid</StatusPill>
		<Money valueInCents={4_860} class="text-lead font-semibold" />
	{/snippet}
	{#snippet open()}
		<StatusPill tone="open" dot>Waiting for approval</StatusPill>
		<Money valueInCents={128_000} class="text-lead font-semibold" />
	{/snippet}
	{#snippet closed()}
		<StatusPill tone="neutral" dot>Closed</StatusPill>
	{/snippet}
	{#snippet rowActions()}
		<RowActionsMenu label="Actions for Travel to the workshop" items={menuItems} />
	{/snippet}
	{#snippet amountOnly()}
		<Money valueInCents={1_250} class="text-lead font-semibold" />
	{/snippet}
	<EntityRow role="listitem" title="Garden tools" href="/app/a" leading={tile} meta={shortFacts} trailing={paid} />
	<EntityRow role="listitem" title="Printing the programme for the summer party" href="/app/b" leading={tile} meta={shortFacts} trailing={paid} />
	<EntityRow role="listitem" title="Workshop" href="/app/c" leading={tile} meta={longFacts} trailing={open} />
	<EntityRow role="listitem" title="Postage" href="/app/d" leading={tile} meta={shortFacts} trailing={amountOnly} />
	<EntityRow role="listitem" title="Deposit" href="/app/e" leading={tile} trailing={open} />
	<EntityRow role="listitem" title="Summer party equipment" href="/app/f" titleExtra={closed} meta={shortFacts} trailing={paid} />
	<EntityRow role="listitem" title="Travel to the workshop" href="/app/g" leading={tile} meta={shortFacts} trailing={open} actions={rowActions} />
{/snippet}

<Story name="Phone layout" exportName="PhoneLayout" asChild>
	<div class="flex flex-wrap items-start gap-8">
		{#each ["compact", "status-first", "regular"] as const as layout (layout)}
			<div class="w-[358px] max-w-full">
				<p class="mb-2 text-meta font-medium text-ink-500">phoneLayout="{layout}"</p>
				<EntityList label="Expenses, {layout}" phoneLayout={layout} data-testid="phone-{layout}">
					{@render phoneRows()}
				</EntityList>
			</div>
		{/each}
	</div>
</Story>

<!-- Content of real length, in a language with long words and in English: a
     name of 8 to 41 letters, a word longer than the row, an amount of five
     figures, a status of three words, no facts, a kebab in every row (German)
     or in some (English). Short names hide what a phone row has to survive. `lang` is
     the page's: it decides whether the browser may hyphenate. -->
{#snippet realRows(lang: "de" | "en", menus = true)}
	{@const rows: RealRow[] = lang === "de"
		? [
				{ title: "Kulturzentrum Alte Spinnerei gGmbH", facts: ["K-0142", "Augsburg"], status: "Überfällig", tone: "critical", cents: 1_248_000, menu: true },
				{ title: "Porto AG", facts: ["K-0107", "München"], status: "Bezahlt", tone: "success", cents: 400, menu: true },
				{ title: "Bayerischer Landesverband für Soziokultur", facts: ["K-0098", "Garmisch-Partenkirchen"], status: "Bezahlt", tone: "success", cents: 128_000, menu: true },
				{ title: "Veranstaltungstechnik Hinterholzer", facts: ["R-2026-018", "14.01.2027"], status: "Wartet auf Freigabe", tone: "open", cents: 327_640, menu: true },
				{ title: "Stadtjugendring", facts: ["R-2026-021", "14.01.2027", "Bühne und Licht", "Fürstenfeldbruck"], status: "Wartet auf Freigabe", tone: "open", cents: 95_000, menu: true },
				{ title: "Café Morgenrot", facts: [], status: "Offen", tone: "open", cents: 14_860, menu: true },
				{ title: "Gemeinnützige Werkstätten Oberland", facts: ["K-0121", "Bad Tölz"], cents: 1_035_000, menu: true },
				{ title: "Donaudampfschifffahrtsgesellschaft Passau", facts: ["K-0077", "Passau"], status: "Bezahlt", tone: "success", cents: 1_248_000, menu: true },
			]
		: [
				{ title: "Riverside Community Arts Centre Ltd", facts: ["C-0142", "Bristol"], status: "Overdue", tone: "critical", cents: 1_248_000 },
				{ title: "Porter & Co", facts: ["C-0107", "York"], status: "Paid", tone: "success", cents: 400 },
				{ title: "Northern Association for Neighbourhood Culture", facts: ["C-0098", "Newcastle upon Tyne"], status: "Paid", tone: "success", cents: 128_000 },
				{ title: "Telecommunications Workshop Hire", facts: ["I-2026-018", "14.01.2027"], status: "Waiting for approval", tone: "open", cents: 327_640, menu: true },
				{ title: "City Youth Ring", facts: ["I-2026-021", "14.01.2027", "Stage and lights", "Weston-super-Mare"], status: "Waiting for approval", tone: "open", cents: 95_000 },
				{ title: "Morning Café", facts: ["C-0033", "Leeds"], cents: 14_860 },
				{ title: "Highland Workshops for Everyone", facts: ["C-0121", "Fort William"], status: "Open", tone: "open", cents: 1_035_000 },
				{ title: "Responsibilities and Representation Trust", facts: ["I-2026-020", "16.01.2027"], status: "Waiting for approval", tone: "open", cents: 1_248_000, menu: true },
			]}
	{#each rows as row (row.title)}
		{#snippet tile()}
			<span class="grid size-9 place-items-center rounded-control bg-canvas text-meta text-ink-500" aria-hidden="true">{row.title[0]}</span>
		{/snippet}
		{#snippet rowMeta()}
			<IdChip value={row.facts[0] ?? ""} />
			{#each row.facts.slice(1) as fact (fact)}<span>{fact}</span>{/each}
		{/snippet}
		{#snippet rowTrail()}
			{#if row.status}<StatusPill tone={row.tone} dot>{row.status}</StatusPill>{/if}
			<Money valueInCents={row.cents} class="text-lead font-semibold" />
		{/snippet}
		{#snippet rowMenu()}
			<RowActionsMenu label="Actions for {row.title}" items={menuItems} />
		{/snippet}
		<EntityRow
			role="listitem"
			title={row.title}
			href="/app/customers"
			leading={tile}
			meta={row.facts.length ? rowMeta : undefined}
			trailing={rowTrail}
			actions={menus && row.menu ? rowMenu : undefined}
		/>
	{/each}
{/snippet}

<Story name="Phone, real lengths" exportName="PhoneRealLengths" asChild>
	<div class="flex flex-wrap items-start gap-8">
		{#each ["de", "en"] as const as lang (lang)}
			{#each ["compact", "regular"] as const as layout (layout)}
				<div class="w-[358px] max-w-full" {lang}>
					<p class="mb-2 text-meta font-medium text-ink-500" lang="en">phoneLayout="{layout}", lang="{lang}"</p>
					<EntityList label="Customers, {lang}, {layout}" phoneLayout={layout} data-testid="real-{lang}-{layout}">
						{@render realRows(lang)}
					</EntityList>
				</div>
			{/each}
		{/each}
	</div>
</Story>

<!-- Where the status stands on a phone: `status-first` gives it one place in
     every row, `compact` puts it at the end of the facts' line or under it. Four
     facts, a long name, a status of three words, a pair of facts in
     one element, and a status in plain words. -->
{#snippet statusRows()}
	{#each STATUS_ROWS as row (row.title)}
		{#snippet rowMeta()}
			{#each row.facts as fact (fact)}<span>{fact}</span>{/each}
			{#if row.pair}<span>{row.pair}</span>{/if}
		{/snippet}
		{#snippet rowTrail()}
			{#if row.plain}<span class="text-meta text-ink-500">{row.status}</span>{:else}<StatusPill tone={row.tone}>{row.status}</StatusPill>{/if}
			<Money valueInCents={row.cents} class="text-lead font-semibold" />
		{/snippet}
		{#snippet rowMenu()}
			<RowActionsMenu label="Actions for {row.title}" items={menuItems} />
		{/snippet}
		<EntityRow role="listitem" title={row.title} href="/app/expenses" meta={rowMeta} trailing={rowTrail} actions={rowMenu} />
	{/each}
{/snippet}

<Story name="Phone, status first" exportName="PhoneStatusFirst" asChild>
	<div class="flex flex-wrap items-start gap-8">
		{#each ["status-first", "compact"] as const as layout (layout)}
			<div class="w-[358px] max-w-full">
				<p class="mb-2 text-meta font-medium text-ink-500">phoneLayout="{layout}"</p>
				<EntityList label="Expenses, {layout}" phoneLayout={layout} data-testid="status-{layout}">
					{@render statusRows()}
				</EntityList>
			</div>
		{/each}
	</div>
</Story>

<!-- A ledger's status track: a settled status has no pill, so its mark or word
     stands on the edge the pills end on, in every layout. -->
<Story name="Phone, settled status" exportName="PhoneSettledStatus" asChild>
	<div class="flex flex-wrap items-start gap-8">
		{#each ["status-first", "compact", "regular"] as const as layout (layout)}
			<div class="w-[358px] max-w-full">
				<p class="mb-2 text-meta font-medium text-ink-500">phoneLayout="{layout}"</p>
				<EntityList label="Ledger, {layout}" phoneLayout={layout} data-testid="settled-{layout}">
					{#each LEDGER_ROWS as row (row.title)}
						{#snippet rowMeta()}{#each row.facts as fact (fact)}<span>{fact}</span>{/each}{/snippet}
						{#snippet rowTrail()}
							<span data-slot="row-status-track" data-ledger class="flex @min-[30rem]:w-28 @min-[30rem]:justify-end">
								<StatusPill tone={row.tone} markTone={row.mark} class={LEDGER_PILL}>{row.status}</StatusPill>
							</span>
							<Money valueInCents={row.cents} class="text-lead font-semibold" />
						{/snippet}
						<EntityRow role="listitem" title={row.title} href="/app/expenses" meta={rowMeta} trailing={rowTrail} />
					{/each}
				</EntityList>
			</div>
		{/each}
	</div>
</Story>

<!-- The German rows in a list without any menu: no column is kept free, the
     amounts end at the row's own edge. -->
<Story name="Phone, no menus" exportName="PhoneNoMenus" asChild>
	<div class="flex flex-wrap items-start gap-8">
		{#each ["compact", "status-first", "regular"] as const as layout (layout)}
			<div class="w-[358px] max-w-full" lang="de">
				<p class="mb-2 text-meta font-medium text-ink-500" lang="en">phoneLayout="{layout}"</p>
				<EntityList label="Customers without actions, {layout}" phoneLayout={layout} data-testid="plain-{layout}">
					{@render realRows("de", false)}
				</EntityList>
			</div>
		{/each}
	</div>
</Story>

<!-- What the trail and the list may hold besides status and amount: two
     pills before the amount, a status alone, a trail with its own display
     class, one hidden on a phone, a name and an amount beside a menu, and a column head whose empty
     action cell is no action. -->
<Story name="Phone, other trails" exportName="PhoneOtherTrails" asChild>
	{#snippet otherFacts()}
		<IdChip value="A-014" />
		<span>12.06.2026</span>
		<span>Workshop materials</span>
	{/snippet}
	{#snippet twoPills()}
		<StatusPill tone="critical" dot>No receipt</StatusPill>
		<StatusPill tone="open" dot>Open</StatusPill>
		<Money valueInCents={4_860} class="text-lead font-semibold" />
	{/snippet}
	{#snippet pillOnly()}<StatusPill tone="success" dot>Active</StatusPill>{/snippet}
	{#snippet sum()}<Money valueInCents={128_000} class="text-lead font-semibold" />{/snippet}
	{#snippet otherMenu()}<RowActionsMenu label="Actions for Deposit" items={menuItems} />{/snippet}
	{#snippet otherHead()}
		<div data-slot="entity-row-grid" data-row-head>
			<span data-slot="entity-row-title">Expense</span>
			<span data-slot="entity-row-trail"><span>Amount</span></span>
			<span data-slot="entity-row-act"><span class="w-11 md:w-10"></span></span>
		</div>
	{/snippet}
	<div class="flex flex-wrap items-start gap-8">
		<div class="w-[358px] max-w-full">
			<EntityList label="Expenses under a column head" header={otherHead} data-testid="trails-headed">
				<EntityRow role="listitem" title="Garden tools" href="/app/a" meta={otherFacts} trailing={twoPills} />
				<EntityRow role="listitem" title="Postage" href="/app/b" meta={otherFacts} trailing={pillOnly} />
				<EntityRow role="listitem" title="Printing" href="/app/c" meta={otherFacts} trailing={twoPills} trailingClass="flex items-center gap-3 overflow-hidden" />
				<EntityRow role="listitem" title="Paint" href="/app/f" meta={otherFacts} trailing={pillOnly} trailingClass="max-md:hidden" />
			</EntityList>
		</div>
		<div class="w-[358px] max-w-full">
			<EntityList label="Expenses without facts" data-testid="trails-bare">
				<EntityRow role="listitem" title="Postage" href="/app/d" trailing={sum} actions={otherMenu} />
				<EntityRow role="listitem" title="Deposit" href="/app/e" trailing={sum} actions={otherMenu} />
			</EntityList>
		</div>
	</div>
</Story>

<!-- People with a standing instead of a sum of their own: the name has its
     line alone, the standing takes the status's place. -->
<Story name="Phone, a standing" exportName="PhoneStanding" asChild>
	<div class="w-[358px] max-w-full">
		<EntityList label="Customers and how they stand" data-testid="phone-standing">
			{#each [
				{ title: "Riverside Community Arts Centre Ltd", place: "Bristol", open: 12_000 },
				{ title: "Porter & Co", place: "York" },
				{ title: "Northern Association for Neighbourhood Culture", place: "Newcastle upon Tyne", open: 1_248_000 },
				{ title: "Telecommunications Workshop Hire", place: "Leeds" },
				{ title: "City Youth Ring", place: "Weston-super-Mare", open: 9_550 },
			] as row (row.title)}
				{#snippet place()}<span>{row.place}</span>{/snippet}
				{#snippet standing()}
					{#if row.open}
						<span class="text-meta text-ink-500">open <Money valueInCents={row.open} class="text-lead font-semibold" /></span>
					{:else}
						<span class="text-meta text-ink-500">all paid</span>
					{/if}
				{/snippet}
				<EntityRow role="listitem" title={row.title} href="/app/customers" meta={place} trailing={standing} trailingKind="standing" />
			{/each}
		</EntityList>
	</div>
</Story>

<Story name="States" exportName="States" asChild>
	<EntityList label="States">
		<EntityRow role="listitem" title="Rest — the whole area is the link" href="/app/mitglieder/m-01" {meta} {trailing} />
		<EntityRow role="listitem" title="With kebab — two tab stops, not three" href="/app/mitglieder/m-02" {meta} {trailing} {actions} />
		<EntityRow role="listitem" title="Open — the status sits in the trailing slot" href="/app/mitglieder/m-03" {meta} trailing={trailingOffen} />
		<EntityRow role="listitem" title="Archived — present, quiet, still operable" href="/app/mitglieder/m-04" muted {meta} {trailing} {titleExtra} />
		<EntityRow role="listitem" title="No door — no href, so no chevron" {meta} {trailing} />
		<EntityRow
			role="listitem"
			title="Weihnachtsmarkt-Stand 2025 — the name wraps, so the year that tells it from 2024 stays"
			href="/app/projekte/p-01"
			{meta}
		/>
	</EntityList>
</Story>

<!--
	The chapter blocks. `!dev` keeps them out of the sidebar; the MDX page pulls
	them in with <Canvas of={…}>. They stay in index.json so the axe check
	still sees them.
-->

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<!-- Wrapped, because a row is never alone: `role="listitem"` without a
				     list parent is its own axe violation. -->
				<EntityList label="Mitgliederliste">
					<EntityRow
						role="listitem"
						title="Huber, Anna"
						href="/app/mitglieder/m-01"
						{meta}
						{trailing}
						{leading}
						{actions}
					/>
				</EntityList>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy}>
			{#snippet specimen()}
				<!-- Wrapped, because a row is never alone: `role="listitem"` without a
				     list parent is its own axe violation. The width is stated: the
				     row is an inline-size container, and inside Anatomy's
				     shrink-to-fit box a container has no content width of its own,
				     so the row collapsed to 0px and the specimen showed only its
				     pins (polish sweep). -->
				<div class="w-[min(40rem,calc(100vw-4rem))]">
					<EntityList label="Mitgliederliste">
						<EntityRow
							role="listitem"
							title="Huber, Anna"
							href="/app/mitglieder/m-01"
							{meta}
							{trailing}
							{leading}
							{actions}
						/>
					</EntityList>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="The name wraps (the default): „…2025“ and „…2024“ are the same line except for four characters, and both stay readable."
			badWhy="truncate at 343px cuts exactly at the year: two different projects then look the same. Truncate only where the START carries the meaning."
		/>
	{/snippet}
</Story>

{#snippet dodontGood()}
	<EntityList label="Projektliste">
		<EntityRow role="listitem" title="Weihnachtsmarkt-Stand 2025" href="/app/projekte/p-01" {meta} />
	</EntityList>
{/snippet}

{#snippet dodontBad()}
	<div class="max-w-[343px]">
		<EntityList label="Projektliste">
			<EntityRow role="listitem" title="Weihnachtsmarkt-Stand 2025" href="/app/projekte/p-01" truncate {meta} />
		</EntityList>
	</div>
{/snippet}

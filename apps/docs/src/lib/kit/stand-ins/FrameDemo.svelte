<!--
	A whole made-up app in the frame, for the stories that ask how the frame
	looks: a list page and a record page with real parts, in Aurora's own brand
	or in a green one with sharp corners. The story is the page; it is not made
	to stand beside another one (LookCompare frames several).
-->
<script lang="ts">
	import { applyBrand, createBrand } from "@aurora/tokens/brand";
	import { AppShell, type AppShellProps, type AppShellSlotState } from "@aurora/svelte/app-shell";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { Button } from "@aurora/svelte/button";
	import type { AuroraBrand } from "@aurora/svelte/context";
	import { EntityList, EntityRow } from "@aurora/svelte/entity-row";
	import { FactsTable } from "@aurora/svelte/facts-table";
	import { ListHead } from "@aurora/svelte/list-toolbar";
	import { Money } from "@aurora/svelte/money-display";
	import { matchNav, type NavItem } from "@aurora/svelte/nav";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { StatCard, StatCardStrip } from "@aurora/svelte/stat-card";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { StickyActionBar } from "@aurora/svelte/sticky-action-bar";
	import * as Table from "@aurora/svelte/table";
	import Bell from "@lucide/svelte/icons/bell";
	import Plus from "@lucide/svelte/icons/plus";
	import Search from "@lucide/svelte/icons/search";
	import X from "@lucide/svelte/icons/x";
	import { tick } from "svelte";
	import { MediaQuery } from "svelte/reactivity";
	import { costsOf, FIELD_JOBS, notesOf, type FieldJob } from "../fixtures/field-jobs";

	interface Props {
		items: NavItem[];
		/** The logo of the Aurora look; the green one wears its monogram. */
		logo: AuroraBrand;
		/** The page it opens on. */
		page?: "list" | "record";
		brand?: "aurora" | "green";
		theme?: string;
		/** The record page pins its own action at the phone's bottom edge. */
		pinned?: boolean;
		/** The record page's way back: a trail, one back link, or a back link in a header without a title. */
		way?: "trail" | "back" | "untitled";
		/** The record page has a title of several lines. */
		longTitle?: boolean;
		/** Opens a little way down the page. */
		scrolled?: boolean;
		/** The list page leads with key figures, in a ListHead that can dock them beside the rows. */
		keyFigures?: boolean;
		/**
		 * What the list page does with the room of a very wide window (from 140rem): key figures beside the rows,
		 * the opened record in their place, or a table with every column. Narrower, the three are the same list; the record stands beside the rows from 160rem.
		 */
		room?: "figures" | "record" | "columns";
		/** A list longer than the window, to see what stays in view beside it. */
		long?: boolean;
		/** The props of the frame that the story is about. */
		look?: Partial<AppShellProps>;
	}
	let { items, logo, page = "list", brand = "aurora", theme = "Light", pinned = false, way = "trail", longTitle = false, scrolled = false, keyFigures = false, room = "figures", long = false, look = {} }: Props =
		$props();

	const ORIGIN = "https://app.example.test";
	const jobs = $derived(long ? [0, 100, 200].flatMap((later) => FIELD_JOBS.map((j) => ({ ...j, id: j.id + later }))) : FIELD_JOBS);
	/** The number the navigation's badge shows too. */
	const unassigned = $derived(jobs.filter((j) => !j.technician).length);
	const BOTTOM = ["dashboard", "jobs", "schedule"];
	const GREEN = createBrand({ id: "frame-demo-green", primary: "#0f7a4d", radius: "sharp" });
	const GREEN_NAME: AuroraBrand = { name: "Northside Repairs" };

	let followed = $state<URL | null>(null);
	let width = $state(0);
	let frame = $state<HTMLElement | null>(null);
	const url = $derived(followed ?? new URL(page === "record" && (room !== "record" || besideFits.current) ? "/jobs/open/1042" : "/jobs/open", ORIGIN));
	const job = $derived(jobs.find((j) => url.pathname === `/jobs/open/${j.id}`));
	const title = $derived((beside ? undefined : job?.title) ?? (beside || url.pathname === "/jobs/open" ? "Open jobs" : (matchNav(items, url).current?.label ?? "Jobs")));
	const wide = $derived(width >= 640);
	const veryWide = new MediaQuery("min-width: 140rem");
	/** The rows, the gap and a record take 123.75rem: under 160rem the list would have to move aside to make room. */
	const besideFits = new MediaQuery("min-width: 160rem");
	/** The job that is open beside the list: the page stays the list, and the address is the job's. */
	const beside = $derived(room === "record" && besideFits.current ? job : undefined);

	/** The scroller of the page: main, or the document. */
	const scroller = () => (look.scroll === "main" ? frame?.querySelector("main") : document.scrollingElement);

	function follow(e: MouseEvent) {
		const href = (e.target as Element).closest("a[href]")?.getAttribute("href");
		if (!href || e.defaultPrevented || /^https?:/.test(href) || href.startsWith("#")) return;
		e.preventDefault();
		const stays = room === "record" && besideFits.current && href.startsWith("/jobs/open");
		followed = new URL(href, ORIGIN);
		if (!stays) scroller()?.scrollTo({ top: 0 });
		// The pane answers the press: its title is read out, and Tab goes on inside it.
		else tick().then(() => frame?.querySelector<HTMLElement>("#job-pane-title")?.focus({ preventScroll: true }));
	}

	/** Closes the pane and hands focus back to the row it was opened from. */
	function closePane() {
		const row = frame?.querySelector<HTMLElement>("[data-open-beside] a[href]");
		followed = new URL("/jobs/open", ORIGIN);
		row?.focus();
	}

	/** Puts the green brand on the frame, in the mode the preview shows. */
	function wear(node: HTMLElement) {
		frame = node;
		$effect(() => {
			if (brand !== "green") return;
			return applyBrand(node, GREEN, theme === "Dark" ? "dark" : "light");
		});
	}

	$effect(() => {
		if (!scrolled || !frame) return;
		const timer = setTimeout(() => scroller()?.scrollTo({ top: 220 }), 100);
		return () => clearTimeout(timer);
	});

	/** A brand with sharp corners says so once, for every form of the navigation. */
	const corners = $derived(
		brand === "green" ? "--au-app-shell-nav-radius: var(--au-radius-control); --au-bottom-nav-action-radius: var(--au-radius-control)" : undefined,
	);
</script>

<svelte:window bind:innerWidth={width} onkeydown={(e) => beside && e.key === "Escape" && !e.defaultPrevented && closePane()} />

{#snippet newJob()}
	<Button size="icon" aria-label="New job"><Plus /></Button>
{/snippet}

{#snippet search(s: AppShellSlotState & { iconOnly: boolean })}
	{#if s.iconOnly}
		<Button size="icon" variant="ghost" aria-label="Search"><Search /></Button>
	{:else}
		<Button variant="outline" class="w-full justify-start text-(--au-ink-3)"><Search />Search jobs, customers</Button>
	{/if}
{/snippet}

{#snippet bell()}
	<Button size="icon" variant="ghost" aria-label="Notifications"><Bell /></Button>
{/snippet}

{#snippet me()}
	<Button size="icon" variant="ghost" aria-label="Account: Robin Example">
		<span class="grid size-8 place-items-center rounded-full bg-(--au-primary-tint) text-xs font-semibold text-(--au-primary-on-tint)">RE</span>
	</Button>
{/snippet}

{#snippet listActions()}
	<!-- One loud act on the page: while a record is open beside the list, it is the record's. -->
	<Button variant={beside ? "outline" : "primary"}><Plus />New job</Button>
{/snippet}

{#snippet jobsMeta()}{jobs.length} open, {unassigned} without a technician{/snippet}

{#snippet jobFigures()}
	<StatCardStrip density="compact" label="Key figures">
		<StatCard label="Open jobs" value={String(jobs.length)} format="count" />
		<StatCard label="Without a technician" value={String(unassigned)} format="count" />
		<StatCard label="Waiting for parts" value="2" format="count" />
		<StatCard label="Late" value="1" format="count" />
	</StatCardStrip>
{/snippet}

{#snippet listPage()}
	{#if keyFigures}
		<ListHead {title} meta={jobsMeta} primary={wide ? listActions : undefined} kpi={beside ? undefined : jobFigures} children={room === "columns" && veryWide.current ? jobTable : jobList} />
	{:else}
		<PageHeader {title} description="Everything that still needs a visit, the next one first." actions={wide ? listActions : undefined} meta={jobsMeta} />
		{@render jobList()}
	{/if}
{/snippet}

{#snippet jobList()}
	<EntityList label={title}>
		{#each jobs as row (row.id)}
			{#snippet facts()}
				<span>{row.site}</span>
				<span>{row.due}</span>
				{#if row.technician}<span>{row.technician}</span>{/if}
			{/snippet}
			{#snippet figures()}
				<StatusPill tone={row.status.tone}>{row.status.label}</StatusPill>
				<Money valueInCents={row.cents} class="text-lead font-semibold" />
			{/snippet}
			{@const open = beside?.id === row.id}
			<EntityRow
				role="listitem"
				title={row.title}
				href="/jobs/open/{row.id}"
				{...open ? { "aria-current": "true" } : {}}
				data-open-beside={open ? "" : undefined}
				class={open ? "bg-[color-mix(in_oklab,var(--au-identity)_6%,transparent)] forced-colors:outline-2 forced-colors:-outline-offset-2" : undefined}
				meta={facts}
				trailing={figures}
			/>
		{/each}
	</EntityList>
{/snippet}

{#snippet jobTable()}
	<Table.Root aria-label={title}>
		<Table.Header>
			<Table.Row>
				<Table.Head>Job</Table.Head>
				<Table.Head>Number</Table.Head>
				<Table.Head>Customer</Table.Head>
				<Table.Head>Site</Table.Head>
				<Table.Head>Appointment</Table.Head>
				<Table.Head>Technician</Table.Head>
				<Table.Head>Contract</Table.Head>
				<Table.Head>Status</Table.Head>
				<Table.Head numeric>Amount</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each jobs as row (row.id)}
				<Table.Row>
					<Table.RowHeader href="/jobs/open/{row.id}">{row.title}</Table.RowHeader>
					<Table.Cell>{row.id}</Table.Cell>
					<Table.Cell>{row.customer}</Table.Cell>
					<Table.Cell>{row.site}</Table.Cell>
					<Table.Cell>{row.due}</Table.Cell>
					<Table.Cell>{row.technician ?? "Not assigned"}</Table.Cell>
					<Table.Cell>{row.contract}</Table.Cell>
					<Table.Cell><StatusPill tone={row.status.tone}>{row.status.label}</StatusPill></Table.Cell>
					<Table.Cell numeric><Money valueInCents={row.cents} class="font-semibold" /></Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
{/snippet}

{#snippet jobFacts(row: FieldJob)}
	<FactsTable
		rows={[
			{ label: "Job", value: String(row.id), variant: "num" },
			{ label: "Customer", value: row.customer },
			{ label: "Site", value: row.site },
			{ label: "Technician", value: row.technician ?? "Not assigned" },
			{ label: "Appointment", value: row.due },
			{ label: "Contract", value: row.contract },
		]}
	/>
{/snippet}

{#snippet jobNotes(row: FieldJob)}
	<ul class="flex flex-col gap-4">
		{#each notesOf(row) as note (note.when)}
			<li class="max-w-[60ch] text-sm text-(--au-ink-2)">
				<p class="text-(--au-ink-3)"><span class="font-medium text-(--au-ink-1)">{note.who}</span>, {note.when}</p>
				<p>{note.what}</p>
			</li>
		{/each}
	</ul>
{/snippet}

{#snippet jobCosts(row: FieldJob)}
	<ul class="flex flex-col gap-2 text-sm text-(--au-ink-2)">
		{#each costsOf(row) as cost (cost.what)}
			<li class="flex justify-between gap-4"><span>{cost.what}</span><Money valueInCents={cost.cents} /></li>
		{/each}
	</ul>
{/snippet}

{#snippet pane()}
	{#if beside}
		<!-- A pane of its own per job: the next one starts at its top, not where the last was scrolled to. -->
		{#key beside.id}
			<aside
				aria-labelledby="job-pane-title"
				class="sticky top-[calc(var(--au-app-shell-inset-top,0px)+1.5rem)] flex max-h-[calc(100dvh-var(--au-app-shell-inset-top,0px)-5.25rem)] flex-col gap-6 overflow-y-auto rounded-(--au-radius-surface) bg-(--au-surface-raised) p-(--au-card-pad) shadow-(--au-elev-1)"
			>
				<header class="flex flex-col gap-4">
					<div class="flex items-start justify-between gap-4">
						<div class="min-w-0">
							<h2 id="job-pane-title" tabindex="-1" class="outline-none text-title font-semibold text-balance text-(--au-ink-1)">{beside.title}</h2>
							<p class="mt-1 text-sm text-(--au-ink-3)">{beside.site}, {beside.due}</p>
						</div>
						<Button size="icon" variant="ghost" class="-me-2 -mt-2" aria-label="Close the job" onclick={closePane}><X /></Button>
					</div>
					<div class="flex flex-wrap items-center justify-between gap-4">
						<StatusPill size="md" tone={beside.status.tone}>{beside.status.label}</StatusPill>
						<Money valueInCents={beside.cents} class="text-title font-semibold" />
					</div>
					<div class="flex gap-2">
						<Button>Complete job</Button>
						<Button variant="outline">Reschedule</Button>
					</div>
				</header>
				<section aria-label="Facts">{@render jobFacts(beside)}</section>
				<section aria-labelledby="job-pane-notes">
					<h3 id="job-pane-notes" class="mb-2 text-lead font-semibold text-(--au-ink-1)">Notes</h3>
					{@render jobNotes(beside)}
				</section>
				<section aria-labelledby="job-pane-costs">
					<h3 id="job-pane-costs" class="mb-2 text-lead font-semibold text-(--au-ink-1)">Costs so far</h3>
					{@render jobCosts(beside)}
				</section>
			</aside>
		{/key}
	{/if}
{/snippet}

{#snippet recordPage(row: FieldJob)}
	{#snippet recordActions()}
		<Button variant="outline">Reschedule</Button>
		<Button>Complete job</Button>
	{/snippet}
	{#snippet pill()}<StatusPill size="md" tone={row.status.tone}>{row.status.label}</StatusPill>{/snippet}
	<PageHeader
		title={way === "untitled" ? undefined : longTitle ? `${row.title} and the yearly inspection of the boiler room` : row.title}
		back={{ href: "/jobs/open", label: "Open jobs" }}
		breadcrumbs={way !== "trail" ? undefined : [{ label: "Jobs", href: "/jobs" }, { label: "Open", href: "/jobs/open" }, { label: String(row.id) }]}
		trailing={pill}
		actions={wide ? recordActions : undefined}
	>
		{#snippet meta()}{row.site}, {row.due}{/snippet}
	</PageHeader>
	<div class="flex flex-col gap-6">
		<section aria-label="Facts" class="rounded-(--au-radius-surface) bg-(--au-surface-raised) p-(--au-card-pad) shadow-(--au-elev-1)">
			<h2 class="mb-2 text-lead font-semibold text-(--au-ink-1)">Facts</h2>
			{@render jobFacts(row)}
		</section>
		<section aria-label="Notes" class="rounded-(--au-radius-surface) bg-(--au-surface-raised) p-(--au-card-pad) shadow-(--au-elev-1)">
			<h2 class="mb-2 text-lead font-semibold text-(--au-ink-1)">Notes</h2>
			{@render jobNotes(row)}
		</section>
		<section aria-label="Costs" class="rounded-(--au-radius-surface) bg-(--au-surface-raised) p-(--au-card-pad) shadow-(--au-elev-1)">
			<h2 class="mb-2 text-lead font-semibold text-(--au-ink-1)">Costs so far</h2>
			{@render jobCosts(row)}
		</section>
	</div>
	{#if pinned && !wide}
		<StickyActionBar reserve>
			<div class="flex gap-2">
				<Button variant="outline" class="flex-1">Reschedule</Button>
				<Button class="flex-1">Complete job</Button>
			</div>
		</StickyActionBar>
	{/if}
{/snippet}

<div use:wear class={[brand === "green" && theme === "Dark" && "dark"]} style={corners}>
	<AuroraRoot brand={brand === "green" ? GREEN_NAME : logo} locale="en" currency="EUR">
		<AppShell {items} bottomItems={BOTTOM} {url} onclick={follow} action={newJob} command={search} actions={bell} account={me} {...look}>
			<!-- The rows keep their width when a job opens beside them: a list with docked figures has 83.75rem of page without them.
			     The aside is as tall as the rows, so the pane in it can stay in view. The table takes the width of a `full` page, but
			     only as far as the page still starts where every other one does. -->
			<PageShell
				width={beside ? "83.75rem" : room === "columns" && veryWide.current ? "min(150rem, 100vw - 32rem)" : "list"}
				aside={beside ? pane : undefined}
				class={beside && "[&_[data-slot=page-shell-aside]]:self-stretch"}
				style={beside ? "--au-page-aside-width: 42rem" : undefined}
			>
				{#if job && !beside}{@render recordPage(job)}{:else}{@render listPage()}{/if}
			</PageShell>
		</AppShell>
	</AuroraRoot>
</div>

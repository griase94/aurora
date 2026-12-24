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
	import Bell from "@lucide/svelte/icons/bell";
	import Plus from "@lucide/svelte/icons/plus";
	import Search from "@lucide/svelte/icons/search";
	import { FIELD_COSTS, FIELD_JOBS, FIELD_NOTES } from "../fixtures/field-jobs";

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
		/** Opens a little way down the page. */
		scrolled?: boolean;
		/** The list page leads with key figures, in a ListHead that can dock them beside the rows. */
		keyFigures?: boolean;
		/** The props of the frame that the story is about. */
		look?: Partial<AppShellProps>;
	}
	let { items, logo, page = "list", brand = "aurora", theme = "Light", pinned = false, scrolled = false, keyFigures = false, look = {} }: Props =
		$props();

	const ORIGIN = "https://app.example.test";
	/** The number the navigation's badge shows too. */
	const unassigned = FIELD_JOBS.filter((j) => !j.technician).length;
	const BOTTOM = ["dashboard", "jobs", "schedule"];
	const GREEN = createBrand({ id: "frame-demo-green", primary: "#0f7a4d", radius: "sharp" });
	const GREEN_NAME: AuroraBrand = { name: "Northside Repairs" };

	let followed = $state<URL | null>(null);
	let width = $state(0);
	let frame = $state<HTMLElement | null>(null);
	const url = $derived(followed ?? new URL(page === "record" ? "/jobs/open/1042" : "/jobs/open", ORIGIN));
	const job = $derived(FIELD_JOBS.find((j) => url.pathname === `/jobs/open/${j.id}`));
	const title = $derived(job?.title ?? (url.pathname === "/jobs/open" ? "Open jobs" : (matchNav(items, url).current?.label ?? "Jobs")));
	const wide = $derived(width >= 640);

	/** The scroller of the page: main, or the document. */
	const scroller = () => (look.scroll === "main" ? frame?.querySelector("main") : document.scrollingElement);

	function follow(e: MouseEvent) {
		const href = (e.target as Element).closest("a[href]")?.getAttribute("href");
		if (!href || e.defaultPrevented || /^https?:/.test(href) || href.startsWith("#")) return;
		e.preventDefault();
		followed = new URL(href, ORIGIN);
		scroller()?.scrollTo({ top: 0 });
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

<svelte:window bind:innerWidth={width} />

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
	<Button><Plus />New job</Button>
{/snippet}

{#snippet jobsMeta()}{FIELD_JOBS.length} open, {unassigned} without a technician{/snippet}

{#snippet jobFigures()}
	<StatCardStrip density="compact" label="Key figures">
		<StatCard label="Open jobs" value={String(FIELD_JOBS.length)} format="count" />
		<StatCard label="Without a technician" value={String(unassigned)} format="count" />
		<StatCard label="Waiting for parts" value="2" format="count" />
		<StatCard label="Late" value="1" format="count" />
	</StatCardStrip>
{/snippet}

{#snippet listPage()}
	{#if keyFigures}
		<ListHead {title} meta={jobsMeta} primary={wide ? listActions : undefined} kpi={jobFigures} children={jobList} />
	{:else}
		<PageHeader {title} description="Everything that still needs a visit, the next one first." actions={wide ? listActions : undefined} meta={jobsMeta} />
		{@render jobList()}
	{/if}
{/snippet}

{#snippet jobList()}
	<EntityList label={title}>
		{#each FIELD_JOBS as row (row.id)}
			{#snippet facts()}
				<span>{row.site}</span>
				<span>{row.due}</span>
				{#if row.technician}<span>{row.technician}</span>{/if}
			{/snippet}
			{#snippet figures()}
				<StatusPill tone={row.status.tone}>{row.status.label}</StatusPill>
				<Money valueInCents={row.cents} class="text-lead font-semibold" />
			{/snippet}
			<EntityRow role="listitem" title={row.title} href="/jobs/open/{row.id}" meta={facts} trailing={figures} />
		{/each}
	</EntityList>
{/snippet}

{#snippet recordPage(row: (typeof FIELD_JOBS)[number])}
	{#snippet recordActions()}
		<Button variant="outline">Reschedule</Button>
		<Button>Complete job</Button>
	{/snippet}
	{#snippet pill()}<StatusPill size="md" tone={row.status.tone}>{row.status.label}</StatusPill>{/snippet}
	<PageHeader
		title={row.title}
		breadcrumbs={[{ label: "Jobs", href: "/jobs" }, { label: "Open", href: "/jobs/open" }, { label: String(row.id) }]}
		trailing={pill}
		actions={wide ? recordActions : undefined}
	>
		{#snippet meta()}{row.site}, {row.due}{/snippet}
	</PageHeader>
	<div class="flex flex-col gap-6">
		<section aria-label="Facts" class="rounded-(--au-radius-surface) bg-(--au-surface-raised) p-(--au-card-pad) shadow-(--au-elev-1)">
			<h2 class="mb-2 text-lead font-semibold text-(--au-ink-1)">Facts</h2>
			<FactsTable
				rows={[
					{ label: "Job", value: String(row.id), variant: "num" },
					{ label: "Customer", value: "Harbour Court management" },
					{ label: "Site", value: row.site },
					{ label: "Technician", value: row.technician ?? "Not assigned" },
					{ label: "Appointment", value: row.due },
					{ label: "Contract", value: "Repairs, by the hour" },
				]}
			/>
		</section>
		<section aria-label="Notes" class="rounded-(--au-radius-surface) bg-(--au-surface-raised) p-(--au-card-pad) shadow-(--au-elev-1)">
			<h2 class="mb-2 text-lead font-semibold text-(--au-ink-1)">Notes</h2>
			<ul class="flex flex-col gap-4">
				{#each FIELD_NOTES as note (note.when)}
					<li class="max-w-prose text-sm text-(--au-ink-2)">
						<p class="text-(--au-ink-3)"><span class="font-medium text-(--au-ink-1)">{note.who}</span>, {note.when}</p>
						<p>{note.what}</p>
					</li>
				{/each}
			</ul>
		</section>
		<section aria-label="Costs" class="rounded-(--au-radius-surface) bg-(--au-surface-raised) p-(--au-card-pad) shadow-(--au-elev-1)">
			<h2 class="mb-2 text-lead font-semibold text-(--au-ink-1)">Costs so far</h2>
			<ul class="flex flex-col gap-2 text-sm text-(--au-ink-2)">
				{#each FIELD_COSTS as cost (cost.what)}
					<li class="flex justify-between gap-4"><span>{cost.what}</span><Money valueInCents={cost.cents} /></li>
				{/each}
			</ul>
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
			<PageShell>
				{#if job}{@render recordPage(job)}{:else}{@render listPage()}{/if}
			</PageShell>
		</AppShell>
	</AuroraRoot>
</div>

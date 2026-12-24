<!--
	The first screen of a signed-in person: what waits for them, how things
	stand, what comes next and what came in last.

	The order in the document is the order on a phone: the work first, then the
	figures, the next payout, the latest claims. On a wide page the work and the
	figures share the first row. Every block brings its own answer: it loads,
	fails and is empty on its own, and the others stand.
-->
<script lang="ts" module>
	export type ClaimStatus = "new" | "checking" | "approved" | "returned" | "paid";

	/** One thing that waits for the person who looks at the screen. */
	export type Task = {
		id: string;
		/** What it is about: it picks the row's icon. */
		kind: "decide" | "receipt" | "payment" | "setup";
		/** What to do, as a sentence with its number: "Decide on 17 claims". */
		title: string;
		/** Why it waits, or since when. */
		reason: string;
		/** The list or the record where it is done, already narrowed to it. */
		href: string;
		/** What it adds up to, in cents. */
		amountCents?: number;
		/** Said in a warning pill when part of it is late: "6 are late". */
		late?: string;
	};

	/** One amount and what makes it readable: the period it covers or what it is compared with. */
	export type Figure = {
		id: string;
		label: string;
		cents: number;
		/** The period or the comparison: "8 claims, due on Friday". */
		against: string;
		/** The records behind the amount. */
		href?: string;
	};

	export type Payout = {
		/** The day the money goes out, `YYYY-MM-DD`. */
		on: string;
		claims: number;
		cents: number;
		/** What has to be true before it can go out, each with the way to put it right. */
		checks: { ok: boolean; label: string; sub?: string; fixHref?: string; fixLabel?: string }[];
		href: string;
	};

	export type LatestClaim = {
		reference: string;
		what: string;
		person: string;
		/** ISO day. */
		submittedAt: string;
		amountCents: number;
		status: ClaimStatus;
		href: string;
	};

	/** What one block has: its data, or that it is still on its way, or that it did not come. */
	export type Block<T> = T | "loading" | "failed";
	export type BlockName = "tasks" | "figures" | "payout" | "latest";
</script>

<script lang="ts">
	import { Button } from "@aurora/svelte/button";
	import { Checklist } from "@aurora/svelte/checklist";
	import { CARD_SURFACE } from "@aurora/svelte/classes";
	import { useAurora } from "@aurora/svelte/context";
	import { formatInstant } from "@aurora/svelte/date";
	import { DrillLink } from "@aurora/svelte/drill-link";
	import { EmptyState } from "@aurora/svelte/empty-state";
	import { EntityList, EntityRow } from "@aurora/svelte/entity-row";
	import { formatMoney, Money } from "@aurora/svelte/money-display";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { Skeleton } from "@aurora/svelte/skeleton";
	import { StatCard, StatCardStrip } from "@aurora/svelte/stat-card";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import CircleCheckBig from "@lucide/svelte/icons/circle-check-big";
	import FileX from "@lucide/svelte/icons/file-x";
	import ListTodo from "@lucide/svelte/icons/list-todo";
	import Undo2 from "@lucide/svelte/icons/undo-2";

	let {
		today,
		tasks,
		figures,
		payout,
		latest,
		claimsHref,
		onretry,
	}: {
		/** Today in the organisation's time zone, `YYYY-MM-DD`. */
		today: string;
		/** What waits for this person, the most pressing first. Empty when nothing does. */
		tasks: Block<Task[]>;
		/** Two or four amounts, all in cents. Empty before there is anything to count: the block then stays away. */
		figures: Block<Figure[]>;
		/** The next payout; `null` when none is planned: the block then stays away. */
		payout: Block<Payout | null>;
		/** The claims that came in last, the newest first. Empty before the first one. */
		latest: Block<LatestClaim[]>;
		/** The whole list. */
		claimsHref: string;
		/** Load blocks again after they failed: one from its place, all of them when none came. */
		onretry?: (blocks: BlockName[]) => void;
	} = $props();

	const uid = $props.id();
	const aurora = useAurora();

	const KIND = { decide: CircleCheckBig, receipt: FileX, payment: Undo2, setup: ListTodo } as const;
	// The same words and tones as the list and the record. A settled status is quiet and keeps its mark.
	const STATUS = {
		new: { label: "New", tone: "info", settled: false },
		checking: { label: "Checking", tone: "open", settled: false },
		approved: { label: "Approved", tone: "success", settled: true },
		returned: { label: "Returned", tone: "warn", settled: false },
		paid: { label: "Paid", tone: "neutral", settled: true },
	} as const;

	/**
	 * Two columns from 60rem of page width, three from 96rem. The rows let the work be taller than the figures
	 * without a hole under either: the second row takes the difference, and the distance between blocks is a
	 * padding of the later one, so that row can be nothing.
	 */
	const COLUMNS =
		"grid gap-x-8 gap-y-section @[60rem]:grid-cols-[minmax(0,1fr)_22rem] @[60rem]:grid-rows-[auto_1fr_auto] @[60rem]:gap-y-0 @[96rem]:grid-cols-[minmax(0,1fr)_22rem_minmax(0,1fr)] @[96rem]:grid-rows-[auto_1fr]";
	/** Without figures and a payout there is no side column: the two lists share the width. */
	const PAIR = "grid items-start gap-x-8 gap-y-section @[60rem]:grid-cols-2";
	const BLOCK = "flex min-w-0 flex-col gap-stack";
	const LATER = "@[60rem]:pt-section";

	const date = (iso: string, dateStyle: "full" | "medium") =>
		formatInstant(iso, { locale: aurora.locale, timeZone: aurora.timeZone, hourCycle: aurora.hourCycle, dateStyle, timeStyle: null });
	const money = (cents: number) => formatMoney(cents, "auto", { locale: aurora.locale, currency: aurora.currency });

	const NAMES: BlockName[] = ["tasks", "figures", "payout", "latest"];
	/** Nothing came at all: that is said once, not four times. */
	const down = $derived([tasks, figures, payout, latest].every((block) => block === "failed"));
	/** Before the first claim there is nothing to count and nothing to pay: the work is to set things up. */
	const first = $derived(Array.isArray(latest) && latest.length === 0);
	const side = $derived(typeof figures === "string" || figures.length > 0 || payout !== null);

	// A failure after the reader's own try is spoken; the one the page arrived with is not.
	let retried = $state<BlockName[]>([]);
	function again(blocks: BlockName[]) {
		retried = [...new Set([...retried, ...blocks])];
		if (onretry) onretry(blocks);
		else location.reload();
	}
</script>

{#snippet failed(name: BlockName, title: string)}
	<div class={CARD_SURFACE}>
		<EmptyState size="inline" character="words" headingLevel={3} live={retried.includes(name)} {title} description="The rest of the page is up to date.">
			{#snippet action()}<Button size="sm" variant="secondary" onclick={() => again([name])}>Try again</Button>{/snippet}
		</EmptyState>
	</div>
{/snippet}

<PageShell width="wide">
	{#if down}
		<EmptyState
			character="words"
			headingLevel={1}
			live={retried.length > 0}
			title="The overview did not load"
			description="Check your connection and try again. Nothing you entered is lost."
		>
			{#snippet action()}<Button onclick={() => again(NAMES)}>Try again</Button>{/snippet}
		</EmptyState>
	{:else}
		<PageHeader title="Overview">
			{#snippet meta()}<span>{date(today, "full")}</span>{/snippet}
		</PageHeader>

		<div class={side ? COLUMNS : PAIR}>
			<section class="{BLOCK} {side ? '@[60rem]:row-span-2' : ''}" aria-labelledby="{uid}-tasks">
				<h2 id="{uid}-tasks" class="text-title-s font-semibold text-ink-900">{first ? "Start here" : "Waiting for you"}</h2>
				{#if tasks === "loading"}
					<EntityList label="Waiting for you" loading loadingRows={3} />
				{:else if tasks === "failed"}
					{@render failed("tasks", "What waits for you did not load")}
				{:else if tasks.length === 0}
					<!-- A quiet day is good news and says so. On a wide page the card is as tall as the figures beside it. -->
					<div class="{CARD_SURFACE} flex grow flex-col justify-center">
						<EmptyState size="inline" character="words" headingLevel={3} title="Nothing waits for you" description="A claim that needs your decision shows up here as soon as it comes in." />
					</div>
				{:else}
					<EntityList label={first ? "Start here" : "Waiting for you"}>
						{#each tasks as task (task.id)}
							{@const Icon = KIND[task.kind]}
							<EntityRow role="listitem" title={task.title} href={task.href} ariaLabel={task.title}>
								{#snippet leading()}<Icon class="size-5 text-ink-500" aria-hidden="true" />{/snippet}
								{#snippet meta()}<span>{task.reason}</span>{/snippet}
								{#snippet trailing()}
									{#if task.late}<StatusPill tone="warn">{task.late}</StatusPill>{/if}
									{#if task.amountCents !== undefined}<Money valueInCents={task.amountCents} />{/if}
								{/snippet}
							</EntityRow>
						{/each}
					</EntityList>
				{/if}
			</section>

			{#if figures === "loading" || figures === "failed" || figures.length > 0}
				<section class="{BLOCK} @[60rem]:col-start-2" aria-labelledby="{uid}-figures">
					<h2 id="{uid}-figures" class="text-title-s font-semibold text-ink-900">How things stand</h2>
					{#if figures === "failed"}
						{@render failed("figures", "The figures did not load")}
					{:else}
						<StatCardStrip>
							{#if figures === "loading"}
								{#each [1, 2, 3, 4] as i (i)}<StatCard label="the figures" value="" format="money" loading />{/each}
							{:else}
								{#each figures as figure (figure.id)}
									<StatCard label={figure.label} value={money(figure.cents)} format="money" sub={figure.against} href={figure.href} empty={figure.cents === 0} />
								{/each}
							{/if}
						</StatCardStrip>
					{/if}
				</section>
			{/if}

			{#if payout}
				<section class="{BLOCK} {LATER} @[60rem]:col-start-2 @[60rem]:row-span-2 @[60rem]:row-start-2 @[96rem]:row-span-1" aria-labelledby="{uid}-payout">
					<h2 id="{uid}-payout" class="text-title-s font-semibold text-ink-900">Next payout</h2>
					{#if payout === "failed"}
						{@render failed("payout", "The next payout did not load")}
					{:else}
						<div class="{CARD_SURFACE} flex flex-col gap-stack p-(--card-pad)">
							{#if payout === "loading"}
								<Skeleton lines={2} label="Loading the next payout" />
								<Skeleton lines={3} label={null} />
							{:else}
								<div class="flex flex-col gap-1">
									<p class="text-body font-semibold text-ink-900">{date(payout.on, "full")}</p>
									<p class="text-meta text-ink-500 tabular-nums">{payout.claims === 1 ? "1 claim" : `${payout.claims} claims`} · {money(payout.cents)}</p>
								</div>
								{#if payout.checks.length > 0}<Checklist items={payout.checks} />{/if}
								<Button variant="secondary" href={payout.href}>Check the payout</Button>
							{/if}
						</div>
					{/if}
				</section>
			{/if}

			<section class="{BLOCK} {side ? `${LATER} @[60rem]:col-start-1 @[60rem]:row-start-3 @[96rem]:col-start-3 @[96rem]:row-span-2 @[96rem]:row-start-1 @[96rem]:pt-0` : ''}" aria-labelledby="{uid}-latest">
				<div class="flex items-baseline justify-between gap-4">
					<h2 id="{uid}-latest" class="text-title-s font-semibold text-ink-900">Latest claims</h2>
					{#if !first}<DrillLink href={claimsHref}>All claims</DrillLink>{/if}
				</div>
				{#if latest === "loading"}
					<EntityList label="Latest claims" loading loadingRows={5} />
				{:else if latest === "failed"}
					{@render failed("latest", "The latest claims did not load")}
				{:else if latest.length === 0}
					<div class={CARD_SURFACE}>
						<EmptyState size="inline" character="words" headingLevel={3} title="No claims yet" description="When someone hands in their first claim, it is listed here." />
					</div>
				{:else}
					<EntityList label="Latest claims">
						{#each latest as claim (claim.reference)}
							{@const status = STATUS[claim.status]}
							<EntityRow role="listitem" title={claim.what} href={claim.href} ariaLabel="Open {claim.what}, {claim.reference}">
								{#snippet meta()}
									<span>{claim.person}</span>
									<span class="tabular-nums">{date(claim.submittedAt, "medium")}</span>
								{/snippet}
								{#snippet trailing()}
									<StatusPill tone={status.settled ? "neutral" : status.tone} markTone={status.tone}>{status.label}</StatusPill>
									<Money valueInCents={claim.amountCents} />
								{/snippet}
							</EntityRow>
						{/each}
					</EntityList>
				{/if}
			</section>
		</div>
	{/if}
</PageShell>

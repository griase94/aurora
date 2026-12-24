<!--
	The first screen of a signed-in person: what waits for them, how things
	stand, what comes next and what came in last.

	The most pressing task leads: it has the page's one large figure and its one
	lit button. The order in the document is the order on a phone: the work, the
	figures, the next payout, the latest claims. On a wide page figures and
	payout stand beside the lists. Every block brings its own answer: it loads,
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
		/** The words on its button while it leads the page: "Start with the oldest". */
		act: string;
		/** What it adds up to, in cents. */
		amountCents?: number;
		/** Said in a warning pill when part of it is late: "6 are late". */
		late?: string;
	};

	/** One amount that no task and no payout on the page says already, with the period it covers or what it is part of. */
	export type Figure = {
		id: string;
		label: string;
		cents: number;
		/** The period the amount covers, or what it is part of: "This year so far", "Of €42,000 for 2026". */
		of: string;
		/** The same amount at another time, over a period just as long; one period for all figures. */
		before?: { cents: number; /** Fits after "vs" and "than": "this time last year". */ period: string };
		/** For an amount that is what is left: the whole it is left of, in cents. A bar shows how much of it is gone. */
		whole?: number;
		/** The records behind the amount. */
		href?: string;
	};

	export type Payout = {
		/** The day the money goes out, `YYYY-MM-DD`. */
		on: string;
		claims: number;
		cents: number;
		/** What has to be true before it can go out, each with the way to put it right. */
		checks: {
			ok: boolean;
			label: string;
			sub?: string;
			fixHref?: string;
			/** The first one is a button of its own: words that stand alone, "Add the IBAN", not "Add it". */
			fixLabel?: string;
		}[];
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
	import { untrack } from "svelte";
	import { Button } from "@aurora/svelte/button";
	import { Checklist } from "@aurora/svelte/checklist";
	import { CARD_SURFACE } from "@aurora/svelte/classes";
	import { useAurora } from "@aurora/svelte/context";
	import { formatInstant } from "@aurora/svelte/date";
	import { Delta } from "@aurora/svelte/delta";
	import { DrillLink } from "@aurora/svelte/drill-link";
	import { EmptyState } from "@aurora/svelte/empty-state";
	import { EntityList, EntityRow } from "@aurora/svelte/entity-row";
	import { Meter } from "@aurora/svelte/meter";
	import { formatMoney, joinMoneyParts, Money, moneyParts } from "@aurora/svelte/money-display";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { Skeleton } from "@aurora/svelte/skeleton";
	import { StatCard, StatCardStrip } from "@aurora/svelte/stat-card";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import CircleCheckBig from "@lucide/svelte/icons/circle-check-big";
	import FileX from "@lucide/svelte/icons/file-x";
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
		/**
		 * Load blocks again after they failed: one from its place, all of them when none came. Set them to `"loading"`
		 * until the answer is there: a second failure is told from the first by what stood between them.
		 */
		onretry?: (blocks: BlockName[]) => void;
	} = $props();

	const uid = $props.id();
	const aurora = useAurora();

	/** Setting up has no picture: its steps are read in their order. */
	const KIND = { decide: CircleCheckBig, receipt: FileX, payment: Undo2, setup: null } as const;
	// The same words and tones as the list and the record. A settled status is quiet and keeps its mark.
	const STATUS = {
		new: { label: "New", tone: "info", settled: false },
		checking: { label: "Checking", tone: "open", settled: false },
		approved: { label: "Approved", tone: "success", settled: true },
		returned: { label: "Returned", tone: "warn", settled: false },
		paid: { label: "Paid", tone: "neutral", settled: true },
	} as const;

	/**
	 * Two columns from 60rem of page width, three from 96rem. The figures and the payout are the second at both. In two,
	 * the latest claims follow right under the work, however much or little of it there is; in three they are the last,
	 * so the columns read, and the Tab key goes, in the order of the document.
	 */
	const COLUMNS =
		"grid gap-x-8 gap-y-section @[60rem]:grid-cols-[minmax(0,1fr)_22rem] @[60rem]:grid-rows-[auto_1fr] @[96rem]:grid-cols-[minmax(0,1fr)_22rem_minmax(0,1fr)] @[96rem]:grid-rows-none";
	const SIDE = "flex min-w-0 flex-col gap-section @[60rem]:col-start-2 @[60rem]:row-span-2 @[60rem]:row-start-1 @[96rem]:row-span-1";
	/** Without figures and a payout there is no side column: the two lists share the width. */
	const PAIR = "grid items-start gap-x-8 gap-y-section @[60rem]:grid-cols-2";
	const BLOCK = "flex min-w-0 flex-col gap-stack";
	/** The task that leads: its sum and its button at the two ends where there is room. */
	const LEAD = `${CARD_SURFACE} flex flex-col gap-4 p-(--card-pad) @[40rem]:flex-row @[40rem]:items-end @[40rem]:justify-between @[40rem]:gap-8`;
	/** The figures keep one size: in the wider cards of a tablet they would grow until they rival the one that leads. */
	const FIGURES = "@[26rem]:@max-[60rem]:[--figure-fit-size:1.25rem]";
	/** The payout's button: as wide as its card in a narrow one, as wide as its words, at the end, where the card is wide. */
	const ACT = "@[30rem]:@max-[60rem]:self-end";
	/** A block's heading also takes the focus when the button under it goes. */
	const HEADING = "text-title-s font-semibold text-ink-900";

	const date = (iso: string, dateStyle: "full" | "medium") =>
		formatInstant(iso, { locale: aurora.locale, timeZone: aurora.timeZone, hourCycle: aurora.hourCycle, dateStyle, timeStyle: null });
	/** A day of this year goes without the year: the line under the title has it. */
	const day = (iso: string) =>
		iso.slice(0, 4) === today.slice(0, 4)
			? new Intl.DateTimeFormat(aurora.locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00Z`))
			: date(iso, "medium");
	const money = (cents: number) => formatMoney(cents, "auto", { locale: aurora.locale, currency: aurora.currency });
	/** The one large amount in two runs, so its cents can stand a step quieter, as StatCard sets them. */
	const large = (cents: number) => {
		const parts = moneyParts(cents, { locale: aurora.locale, currency: aurora.currency });
		const text = joinMoneyParts(parts);
		const cut = parts.fraction ? text.lastIndexOf(parts.decimal + parts.fraction) : text.length;
		return { main: text.slice(0, cut), rest: text.slice(cut) };
	};

	const NAMES: BlockName[] = ["tasks", "figures", "payout", "latest"];
	/** Nothing came at all: that is said once, not four times. */
	const down = $derived([tasks, figures, payout, latest].every((block) => block === "failed"));
	/**
	 * Before the first claim there is nothing to count and nothing to pay: a block that is still on its way is not
	 * announced then, unless the reader has just asked for it.
	 */
	const none = $derived(Array.isArray(latest) && latest.length === 0);
	/** The first day's work is to set things up. */
	const first = $derived(none && Array.isArray(tasks) && tasks.length > 0);
	/** One lit button on the page: the first task's, and the payout's on a day without one. */
	const quiet = $derived(Array.isArray(tasks) && tasks.length === 0);

	const planned = $derived(payout && typeof payout === "object" ? payout : null);
	/**
	 * What keeps the payout back and can be put right: the first of it is the block's button, since a payout that cannot
	 * go out yet has nothing to offer. The others keep their link beside them.
	 */
	const fix = $derived(planned?.checks.find((check) => !check.ok && check.fixHref));
	const checks = $derived((planned?.checks ?? []).map((check) => (check === fix ? { ...check, fixHref: "" } : check)));
	/** There is something to do about it: it can go out, or what keeps it back can be put right. */
	const actionable = $derived(fix !== undefined || (planned?.checks ?? []).every((check) => check.ok));

	// What became of the reader's own tries. A failure the page arrived with is not spoken, and neither is the one the
	// reader has just pressed "Try again" on: the one that comes after it is news.
	let tries = $state<Partial<Record<BlockName, "asked" | "away">>>({});
	const shown = (name: "figures" | "payout") => !none || tries[name] !== undefined;
	const showFigures = $derived(figures === "loading" ? shown("figures") : figures === "failed" || figures.length > 0);
	const showPayout = $derived(payout === "loading" ? shown("payout") : payout !== null);
	const side = $derived(showFigures || showPayout);

	let pressed: BlockName | "page" | undefined;
	/** The heading that took the focus last: it can go with its block, or with the page when everything fails again. */
	let holder: HTMLElement | undefined;
	let head = $state<HTMLElement | null>(null);
	let outage = $state<HTMLElement | null>(null);
	function again(blocks: BlockName[]) {
		pressed = blocks.length > 1 ? "page" : blocks[0];
		for (const name of blocks) tries[name] = "asked";
		if (onretry) onretry(blocks);
		else location.reload();
	}
	$effect(() => {
		const now = { tasks, figures, payout, latest };
		untrack(() => {
			let lost = holder !== undefined && !holder.isConnected;
			for (const name of NAMES) {
				if (!tries[name] || now[name] === "failed") continue;
				if (tries[name] === "asked") lost = true;
				if (now[name] === "loading") tries[name] = "away";
				else delete tries[name];
			}
			if (lost) settle();
		});
	});
	/**
	 * The pressed button went with the failure it stood under: the heading above that place takes the focus, and the
	 * page's own where the block has gone too.
	 */
	function settle() {
		holder = undefined;
		if (document.activeElement && document.activeElement !== document.body) return;
		const title = (pressed !== "page" && document.getElementById(`${uid}-${pressed}`)) || (head ?? outage)?.querySelector<HTMLElement>("h1");
		if (!title) return;
		title.tabIndex = -1;
		title.focus();
		holder = title;
	}
</script>

{#snippet failed(name: BlockName, title: string)}
	<div class={CARD_SURFACE}>
		<EmptyState size="inline" character="words" headingLevel={3} live={tries[name] === "away"} {title} description="The rest of the page is not affected.">
			{#snippet action()}<Button size="sm" variant="secondary" onclick={() => again([name])}>Try again</Button>{/snippet}
		</EmptyState>
	</div>
{/snippet}

<PageShell width="wide">
	{#if down}
		<div bind:this={outage}>
			<EmptyState
				character="words"
				headingLevel={1}
				live={NAMES.some((name) => tries[name] === "away")}
				title="The overview did not load"
				description="Check your connection and try again."
			>
				{#snippet action()}<Button onclick={() => again(NAMES)}>Try again</Button>{/snippet}
			</EmptyState>
		</div>
	{:else}
		<PageHeader bind:ref={head} title="Overview">
			{#snippet meta()}<span>{date(today, "full")}</span>{/snippet}
		</PageHeader>

		<div class={side ? COLUMNS : PAIR}>
			<section class={BLOCK} aria-labelledby="{uid}-tasks">
				<h2 id="{uid}-tasks" class={HEADING}>{first ? "Start here" : "Waiting for you"}</h2>
				{#if tasks === "loading"}
					<!-- As tall as the task that will lead, so nothing below it moves. -->
					<div class={LEAD}>
						<div class="flex min-w-0 flex-col gap-1">
							<Skeleton lineRole="lead" class="w-44" label={null} />
							<Skeleton lineRole="meta" class="w-52" label={null} />
							<Skeleton shape="block" class="mt-2 h-8 w-40 @[40rem]:h-9" label={null} />
						</div>
						<Skeleton shape="block" class="h-11 w-full @[40rem]:w-44" label={null} />
					</div>
					<EntityList label="Waiting for you" loading loadingRows={2} />
				{:else if tasks === "failed"}
					{@render failed("tasks", "What waits for you did not load")}
				{:else if tasks.length === 0}
					<!-- A quiet day is good news and says so in the shape the work has. -->
					<EntityRow title="No claim waits for you">
						{#snippet leading()}<CircleCheckBig class="size-5 text-severity-success-text" aria-hidden="true" />{/snippet}
						{#snippet meta()}<span>A claim that needs your decision shows up here as soon as it comes in.</span>{/snippet}
					</EntityRow>
				{:else}
					{@const lead = tasks[0]!}
					<div class={LEAD}>
						<div class="flex min-w-0 flex-col gap-1">
							<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
								<h3 class="text-lead font-semibold text-pretty wrap-anywhere text-ink-900">{lead.title}</h3>
								{#if lead.late}<StatusPill tone="warn">{lead.late}</StatusPill>{/if}
							</div>
							<p class="text-meta text-pretty wrap-anywhere text-ink-500">{lead.reason}</p>
							{#if lead.amountCents !== undefined}
								{@const sum = large(lead.amountCents)}
								<p class="pt-2 text-figure-s font-semibold whitespace-nowrap text-ink-900 tabular-nums @[40rem]:text-figure">{sum.main}<span class="text-figure-cents">{sum.rest}</span></p>
							{/if}
						</div>
						<Button href={lead.href} class="shrink-0">{lead.act}</Button>
					</div>
					{#if tasks.length > 1}
						<EntityList label={first ? "Then" : "Also waiting"}>
							{#each tasks.slice(1) as task (task.id)}
								{@const Icon = KIND[task.kind]}
								{#snippet icon()}{#if Icon}<Icon class="size-5 text-ink-500" aria-hidden="true" />{/if}{/snippet}
								<EntityRow role="listitem" title={task.title} href={task.href} ariaLabel={task.title} leading={Icon ? icon : undefined}>
									{#snippet meta()}<span>{task.reason}</span>{/snippet}
									{#snippet trailing()}
										{#if task.late}<StatusPill tone="warn">{task.late}</StatusPill>{/if}
										{#if task.amountCents !== undefined}<Money valueInCents={task.amountCents} />{/if}
									{/snippet}
								</EntityRow>
							{/each}
						</EntityList>
					{/if}
				{/if}
			</section>

			{#if side}
				<div class={SIDE}>
					{#if showFigures}
						<section class={BLOCK} aria-labelledby="{uid}-figures">
							<h2 id="{uid}-figures" class={HEADING}>How things stand</h2>
							{#if figures === "failed"}
								{@render failed("figures", "The figures did not load")}
							{:else}
								<StatCardStrip class={FIGURES}>
									{#if figures === "loading"}
										{#each [1, 2] as i (i)}<StatCard label="the figures" value="" format="money" loading />{/each}
									{:else}
										{#each figures as figure (figure.id)}
											{@const { before, whole } = figure}
											{#snippet more()}{#if before}<Delta value={figure.cents} previous={before.cents} period={before.period} format={money} size="sm" />{/if}{#if whole !== undefined}<Meter label="Used" readout="percent" size="sm" meaning="limit" value={Math.max(0, whole - figure.cents)} max={whole} format={money} class="w-full" />{/if}{/snippet}
											<StatCard label={figure.label} value={money(figure.cents)} format="money" sub={figure.of} meta={before || whole !== undefined ? more : undefined} href={figure.href} empty={figure.cents === 0} />
										{/each}
									{/if}
								</StatCardStrip>
							{/if}
						</section>
					{/if}

					{#if payout && showPayout}
						<section class={BLOCK} aria-labelledby="{uid}-payout">
							<div class="flex items-baseline justify-between gap-4">
								<h2 id="{uid}-payout" class={HEADING}>Next payout</h2>
								{#if planned && fix}<DrillLink href={planned.href}>Check the payout</DrillLink>{/if}
							</div>
							{#if payout === "failed"}
								{@render failed("payout", "The next payout did not load")}
							{:else}
								<div class="{CARD_SURFACE} flex flex-col gap-stack p-(--card-pad)">
									{#if payout === "loading"}
										<!-- Silent: of several loading sentences at once only the last is heard, and the other blocks bring theirs. -->
										<Skeleton lines={2} label={null} />
										<div>
											<div class="py-2.5"><Skeleton label={null} /></div>
											<div class="py-2.5"><Skeleton lines={2} label={null} /></div>
										</div>
										<Skeleton shape="block" class="h-11 w-full {ACT} @[30rem]:@max-[60rem]:w-36" label={null} />
									{:else}
										<div class="flex flex-col gap-1">
											<div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
												<p class="text-body font-semibold text-ink-900">{date(payout.on, "full")}</p>
												<Money valueInCents={payout.cents} class="text-body font-semibold" />
											</div>
											<p class="text-meta text-ink-500 tabular-nums">{payout.claims === 1 ? "1 claim" : `${payout.claims} claims`}</p>
										</div>
										{#if checks.length > 0}<Checklist items={checks} />{/if}
										<Button class={ACT} variant={quiet && actionable ? "primary" : "secondary"} href={fix?.fixHref ?? payout.href} aria-label={fix && !fix.fixLabel ? `Put it right: ${fix.label}` : undefined}>
											{fix ? (fix.fixLabel ?? "Put it right") : "Check the payout"}
										</Button>
									{/if}
								</div>
							{/if}
						</section>
					{/if}
				</div>
			{/if}

			<section class="{BLOCK} {side ? '@[60rem]:col-start-1 @[96rem]:col-start-3 @[96rem]:row-start-1' : ''}" aria-labelledby="{uid}-latest">
				<div class="flex items-baseline justify-between gap-4">
					<h2 id="{uid}-latest" class={HEADING}>Latest claims</h2>
					{#if !none}<DrillLink href={claimsHref}>All claims</DrillLink>{/if}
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
									<span class="tabular-nums">{day(claim.submittedAt)}</span>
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

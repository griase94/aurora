<!--
	The end of a period: what still keeps it open, what it came to, and the act
	that closes it for good, until somebody reopens it with a reason.

	The heading of the first block is the answer: what keeps the month open,
	that it can be closed, or that it is. Its card has the page's one lit
	button, which is always the next step. The figures stand beside it, because
	closing means to say that they are right.

	The screen fetches nothing. The month is part of the address (`periodHref`);
	closing and reopening are posts of their own, with the `period` they are
	about, and their answer is the page with the month as it stands now, or
	with `refusal`.
-->
<script lang="ts" module>
	/** One thing that has to be true before the month can be closed. */
	export type Check = {
		ok: boolean;
		/** Names what is settled or what is missing: "3 claims wait for a decision". */
		label: string;
		/** The value of what is settled, or what follows from what is missing. */
		sub?: string;
		/** Where it is put right. */
		fixHref?: string;
		/** The first one is a button of its own: words that stand alone, "Decide on 3 claims", not "Decide". */
		fixLabel?: string;
	};

	/** What came in or went out under one name. */
	export type Flow = {
		id: string;
		label: string;
		/** Below zero for what went out. */
		cents: number;
	};

	export type Month = {
		/** `YYYY-MM`. */
		period: string;
		/** What has to be true before it is closed. */
		checks: Check[];
		/** What came in, then what went out, each with the largest first; ten at most. What does not fit is one "Other" of what came in and one of what went out, both among the ten: a single one for both would make the two sums wrong. Empty when nothing moved. */
		flows: Flow[];
		/** What the flows come to. */
		leftCents: number;
		/** The same figure for a month before; it shows once this one is complete. */
		before?: { cents: number; /** Fits after "vs" and "than": "July". */ period: string };
		/** All bookings of the month. */
		ledgerHref: string;
		/** Set while a month that was closed is open again. */
		reopened?: { /** ISO day. */ on: string; by: string; reason: string };
	} & (
		| {
				/** `running`: the month is not over, so it cannot be closed yet. */
				state: "running" | "open";
				closed?: undefined;
		  }
		| {
				state: "closed";
				/** Who closed it, and the report that came of it. */
				closed: { /** ISO day. */ on: string; by: string; reportHref: string };
		  }
	);

	/** A month before this one. */
	export type EarlierMonth = {
		period: string;
		leftCents: number;
		/** ISO day; missing while the month is still open. */
		closedOn?: string;
		href: string;
	};

	export type Act = "close" | "reopen";

	/** A post the server refused; why, in a sentence. `reason`: what was typed for a refused reopening, so nobody types it again. */
	export type CloseRefusal = { ok: false; act: Act; period: string; message: string; reason?: string };
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { announce } from "@aurora/svelte/a11y";
	import { BarList } from "@aurora/svelte/bar-list";
	import { Button } from "@aurora/svelte/button";
	import { Callout } from "@aurora/svelte/callout";
	import { Checklist } from "@aurora/svelte/checklist";
	import { CARD_SURFACE } from "@aurora/svelte/classes";
	import { ConfirmDialog } from "@aurora/svelte/confirm-dialog";
	import { useAurora } from "@aurora/svelte/context";
	import { formatPeriod, periodRange, shiftPeriod } from "@aurora/svelte/date";
	import { Delta } from "@aurora/svelte/delta";
	import * as Dialog from "@aurora/svelte/dialog";
	import { DrillLink } from "@aurora/svelte/drill-link";
	import { EmptyState } from "@aurora/svelte/empty-state";
	import { EntityList, EntityRow } from "@aurora/svelte/entity-row";
	import * as Field from "@aurora/svelte/field";
	import { formatMoney, joinMoneyParts, Money, moneyParts } from "@aurora/svelte/money-display";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { PeriodPicker } from "@aurora/svelte/period-picker";
	import { Skeleton } from "@aurora/svelte/skeleton";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { Textarea } from "@aurora/svelte/textarea";
	import CircleCheckBig from "@lucide/svelte/icons/circle-check-big";
	import Lock from "@lucide/svelte/icons/lock";

	let {
		today,
		period,
		month: loaded,
		earlier = [],
		closedMonths,
		firstPeriod,
		periodHref,
		switching = false,
		closers,
		problem = null,
		refusal = null,
		pending = null,
		formActions,
		onact,
		onretry,
	}: {
		/** Today in the organisation's time zone, `YYYY-MM-DD`. */
		today: string;
		/** The month in the address, `YYYY-MM`; known before the month itself has loaded. */
		period: string;
		/** The month; `undefined` while it loads. One that is not the month in the address counts as still loading. */
		month?: Month;
		/** The months before it, the latest first; four or five are plenty. Empty for the first one. */
		earlier?: EarlierMonth[];
		/** Every closed month, also those after this one: the picker locks them, and only the last one can be reopened. */
		closedMonths: readonly string[];
		/** The first month there are books for. */
		firstPeriod: string;
		/** The page's address for another month. */
		periodHref: (period: string) => string;
		/** The page for another month is on its way. */
		switching?: boolean;
		/** Who may close a month, when the person signed in may not: the page then only shows how it stands. Empty where nobody is to be named. */
		closers?: string[];
		/** The month could not be loaded. */
		problem?: { title: string; description: string } | null;
		/** The last post that was refused; `null` otherwise. */
		refusal?: CloseRefusal | null;
		/** The post on its way: set it in `onact`, and keep it until the answer stands on the page. */
		pending?: Act | null;
		/** Where the two posts go, each with its `period`; reopening also carries the `reason`. By default the page's own `?/close` and `?/reopen`, at the month's address. */
		formActions?: Record<Act, string>;
		/** A post is about to be sent; `event.preventDefault()` takes it over. */
		onact?: (act: Act, event: SubmitEvent) => void;
		/** Load the month again after it failed. Without it the page's address is fetched afresh. */
		onretry?: () => void;
	} = $props();

	const uid = $props.id();
	const aurora = useAurora();

	/**
	 * Two columns from 52rem of page width, a large tablet's, three from 96rem. The figures are the second at both; the months before
	 * follow under the work in two and are the last of three, so the columns read in the order of the document.
	 */
	const COLUMNS =
		"grid gap-x-8 gap-y-section @[52rem]:grid-cols-[minmax(0,1fr)_22rem] @[52rem]:grid-rows-[auto_1fr] @[60rem]:grid-cols-[minmax(0,1fr)_26rem] @[96rem]:grid-cols-[minmax(0,1fr)_28rem_minmax(0,1fr)] @[96rem]:grid-rows-none";
	const FIGURES = "@[52rem]:col-start-2 @[52rem]:row-span-2 @[52rem]:row-start-1 @[96rem]:row-span-1";
	const EARLIER = "@[52rem]:col-start-1 @[96rem]:col-start-3 @[96rem]:row-start-1";
	const BLOCK = "flex min-w-0 flex-col gap-stack";
	const HEADING = "text-title-s font-semibold text-balance text-ink-900";
	const CARD = `${CARD_SURFACE} flex flex-col gap-stack p-(--card-pad)`;
	/** The figure and its bars are two groups. */
	const FIGURES_CARD = `${CARD_SURFACE} flex flex-col gap-6 p-(--card-pad)`;
	/** The card's acts, the next step last: as wide as a narrow card, as wide as their words where the card is wide. */
	/** The main act on top on a phone, as in a dialog, and last where they stand in a row. */
	const FOOT = "flex flex-col-reverse gap-3 @[30rem]:flex-row @[30rem]:justify-end";

	/** A day of this year goes without the year. It never breaks between its number and its month. */
	const day = (iso: string) =>
		new Intl.DateTimeFormat(aurora.locale, {
			calendar: "gregory",
			day: "numeric",
			month: "long",
			year: iso.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
			timeZone: "UTC",
		})
			.format(new Date(`${iso}T00:00Z`))
			.replaceAll(" ", "\u00a0");
	/** A month of this year goes without the year. */
	const nameOf = (at: string) =>
		at.slice(0, 4) === today.slice(0, 4)
			? new Intl.DateTimeFormat(aurora.locale, { calendar: "gregory", month: "long", timeZone: "UTC" }).format(new Date(`${at}-01T00:00Z`))
			: formatPeriod(at, aurora.locale);
	const money = (cents: number) => formatMoney(cents, "auto", { locale: aurora.locale, currency: aurora.currency });
	/** The one large amount in two runs, so its cents can stand a step quieter, as StatCard sets them. */
	const large = (cents: number) => {
		const parts = moneyParts(cents, { locale: aurora.locale, currency: aurora.currency });
		const text = joinMoneyParts(parts);
		const cut = parts.fraction ? text.lastIndexOf(parts.decimal + parts.fraction) : text.length;
		return { main: text.slice(0, cut), rest: text.slice(cut) };
	};

	const month = $derived(loaded?.period === period ? loaded : undefined);
	const name = $derived(nameOf(period));
	const missing = $derived(month?.checks.filter((check) => !check.ok) ?? []);
	const mayAct = $derived(closers === undefined);
	const ready = $derived(month?.state === "open" && missing.length === 0);
	const closed = $derived(month?.state === "closed");
	/** Everything the list asks for is true again, but whether the reason is dealt with only the reader knows. */
	const reviewing = $derived(ready && month?.reopened !== undefined);
	/** The figures are what the month came to; until then they are only what is booked so far, and nothing to compare. */
	const final = $derived(closed || (ready && !reviewing));
	/** Months close in their order, so only the last closed one can be opened again: `undefined` when that is this one. */
	const laterClosed = $derived(closed ? closedMonths.filter((at) => at > period).sort().at(-1) : undefined);
	const reopenable = $derived(closed && mayAct && laterClosed === undefined);
	const cameIn = $derived((month?.flows ?? []).reduce((sum, flow) => sum + Math.max(0, flow.cents), 0));
	const wentOut = $derived((month?.flows ?? []).reduce((sum, flow) => sum + Math.min(0, flow.cents), 0));

	/** The answer the page is opened for, as the heading of its first block. */
	const verdict = $derived.by(() => {
		if (!month) return "";
		if (month.state === "closed") return `${name} is closed`;
		if (month.state === "running") return `${name} is still running`;
		if (reviewing) return `${name} is open again`;
		if (missing.length === 0) return `${name} can be closed`;
		return missing.length === 1 ? `One thing keeps ${name} open` : `${missing.length.toLocaleString(aurora.locale)} things keep ${name} open`;
	});
	/** What that means, in one sentence. */
	const meaning = $derived.by(() => {
		if (!month) return "";
		if (month.state === "closed") return `${month.closed.by} closed it on ${day(month.closed.on)}. Its figures are fixed.`;
		if (month.state === "running") return `It can be closed from ${day(periodRange(shiftPeriod(period, 1)).start)}. What is still open can be settled before then.`;
		if (reviewing) return mayAct ? "Close it again once this is put right." : "It is closed again once this is put right.";
		return missing.length === 0 ? "Everything is settled. Closing fixes the figures." : "Closing fixes the figures, so this has to be settled first.";
	});

	/** For somebody who may not close it: who can, and from when. */
	const whoCloses = $derived.by(() => {
		if (!month || mayAct || month.state === "closed") return "";
		if (!closers?.length) return "You can see how it stands, but not close it.";
		const who = new Intl.ListFormat(aurora.locale, { type: "disjunction" }).format(closers);
		if (month.state === "running") return `${who} can close it then.`;
		if (reviewing) return `${who} can close it then.`;
		return ready ? `${who} can close it.` : `${who} can close it once that is settled.`;
	});

	/** What is missing comes first; the first of it that can be put right is the block's button, the others keep their link. */
	const fix = $derived(mayAct ? missing.find((check) => check.fixHref) : undefined);
	const checks = $derived(
		[...missing, ...(month?.checks.filter((check) => check.ok) ?? [])].map((check) => (check === fix || !mayAct ? { ...check, fixHref: undefined } : check)),
	);

	/** An action like `?/close` replaces the address's query, and the month may live there: so it goes behind the month's own address. */
	const actionOf = (act: Act) => {
		const at = periodHref(period).split("#")[0]!;
		return formActions?.[act] ?? `${at}${at.includes("?") ? "&" : "?"}/${act}`;
	};

	/** The refusal the reader has answered with another try: over, although the app may still hold it. */
	let past = $state.raw<CloseRefusal | null>(null);
	const refused = $derived(
		refusal && refusal !== past && pending === null && refusal.period === month?.period && (refusal.act === "reopen") === closed ? refusal : null,
	);

	let closing = $state(false);
	let reopening = $state(false);
	let reason = $state("");
	/** The month the typed reason is about. */
	let reasonFor: string | undefined;
	/** The month the open dialog is about: it keeps it while it closes, whatever stands behind it by then. */
	let asked = $state<string>();
	const askedName = $derived(nameOf(asked ?? period));
	let reasonMissing = $state(false);
	let closeForm = $state<HTMLFormElement>();
	let closeButton = $state<HTMLElement | null>(null);
	let reopenButton = $state<HTMLElement | null>(null);
	let answer = $state<HTMLElement>();
	let shell = $state<HTMLElement | null>(null);

	function ask(act: Act) {
		past = refusal;
		landing = false;
		reasonMissing = false;
		asked = period;
		// Asked anew, so the page a post was to lead to has not come.
		if (quietUntil === Infinity) quietUntil = 0;
		if (act === "close") {
			closing = true;
			return;
		}
		// A reason belongs to one reopening: it outlives a dialog given up and a refusal, not the month.
		if (reasonFor !== period) reason = "";
		reasonFor = period;
		reopening = true;
	}
	/** The month has stood here once: only the first one can come with a refusal of a post that loaded the page. */
	let met = false;
	/** The refusal the open dialog has shown, and with that said. It keeps it on its way out, and takes no new one then. */
	let shown = $state.raw<CloseRefusal | null>(null);
	/** The refusal the page has said. Each one is said once, here or in the dialog. */
	let said: CloseRefusal | null = null;
	function say(from: HTMLElement | null) {
		if (!refused || refused === said || refused === shown) return;
		said = refused;
		announce(refused.message, { from });
	}
	/** The dialog leaves because its act is gone, and its button with it: `land` is still to come. */
	let landing = false;
	/** Where the focus went back to something else than that button, `land` never comes: then the page says the refusal itself. */
	let late: ReturnType<typeof setTimeout> | undefined;
	const LANDS_WITHIN_MS = 300;
	$effect(() => () => clearTimeout(late));
	$effect(() => {
		// Another month, or none that could be loaded: whatever was asked is not about what stands here now.
		if (problem || period !== asked) {
			closing = false;
			reopening = false;
		}
		// On its way: a post that waits for its answer keeps its dialog, and its reason.
		if (!month) return;
		// The answer has come, somebody else was faster, or the right to do it is gone: there is nothing left to ask.
		if (untrack(() => (closing && !(ready && mayAct)) || (reopening && !reopenable))) {
			landing = true;
			clearTimeout(late);
			late = setTimeout(() => {
				if (!landing) return;
				landing = false;
				say(shell);
			}, LANDS_WITHIN_MS);
		}
		if (!ready || !mayAct) closing = false;
		if (!reopenable) reopening = false;
		if (!closed) reasonFor = undefined;
		if (met) return;
		met = true;
		const arrived = untrack(() => refused);
		if (arrived?.act === "reopen" && reopenable) {
			asked = period;
			reasonFor = period;
			reason = arrived.reason ?? "";
			reopening = true;
		} else if (arrived) untrack(land)?.focus();
	});
	// After the effect above, so a dialog that has nothing left to ask counts as closed.
	$effect(() => {
		if (!refused) return;
		if (untrack(() => closing || reopening)) shown = refused;
		// The dialog was given up before the answer came: nothing else would say it.
		else if (!landing) untrack(() => say(shell));
	});
	/** After an act the button that opened the dialog is gone: the heading says what came of it. */
	function land() {
		landing = false;
		const title = answer ?? shell?.querySelector<HTMLElement>("h1") ?? null;
		if (!title) return null;
		title.tabIndex = -1;
		// It shows no ring, so it has to be in sight.
		title.scrollIntoView({ block: "nearest" });
		say(title);
		return title;
	}

	/**
	 * No press counts before this moment: a second one was meant for the first. A post that loads the page holds the next
	 * one until the page has gone; one that an app takes over without `pending`, for a moment.
	 */
	let quietUntil = 0;
	const AFTER_A_POST_MS = 2_000;
	$effect(() => {
		// The answer is there, or `pending` says from here on when the next post may go.
		void [loaded, refusal, pending];
		quietUntil = 0;
	});
	const send = (act: Act) => (event: SubmitEvent) => {
		// On its way out the dialog can still be pressed, over another month.
		const gone = act === "reopen" && !(reopening && asked === month?.period);
		if (gone || pending !== null || performance.now() < quietUntil) {
			event.preventDefault();
			return;
		}
		if (act === "reopen" && !reason.trim()) {
			event.preventDefault();
			reasonMissing = true;
			document.getElementById(`${uid}-reason`)?.focus();
			return;
		}
		past = refusal;
		onact?.(act, event);
		if (pending === null) quietUntil = event.defaultPrevented ? performance.now() + AFTER_A_POST_MS : Infinity;
	};

	/** The failure the reader has pressed "Try again" on, or that it loads since; `undefined` while nobody has. */
	let tried = $state.raw<object | "loading" | null | undefined>();
	$effect(() => {
		if (tried === undefined) return;
		// It loads: whatever comes then is news, the same failure once more included.
		if (!month && !problem) tried = "loading";
		if ((!month && !problem) || problem === tried) return;
		tried = undefined;
		// The button that was pressed is gone, so the page is read from its heading.
		const title = untrack(() => shell)?.querySelector<HTMLElement>("h1") ?? null;
		if (!title) return;
		title.tabIndex = -1;
		title.focus();
		if (problem) announce(problem.description, { from: title });
	});
	function again() {
		tried = problem;
		if (onretry) {
			onretry();
			return;
		}
		// The page's own address, fetched afresh, without the mark a form action left in its query. Not a reload, which after
		// a post would offer to send it again.
		const kept = [...new URLSearchParams(location.search)].filter(([key]) => !key.startsWith("/"));
		const query = new URLSearchParams(kept).toString();
		location.assign(location.origin + location.pathname + (query ? `?${query}` : ""));
	}
</script>

<!-- Back from the page the post led to, on a page the browser had kept. -->
<svelte:window onpageshow={() => (quietUntil = 0)} />

<PageShell width="wide" bind:ref={shell}>
	<PageHeader title="Month end">
		{#snippet actions()}
			<!-- As wide as the last column under it: the figures' in two columns, from 96rem the months' before, half of what the figures and two gaps leave. -->
			<PeriodPicker
				aria-label="Month"
				layout="fill"
				class="w-full @[30rem]:w-80 @[52rem]:w-88 @[60rem]:w-104 @[96rem]:w-[calc((100cqw-32rem)/2)]"
				value={period}
				min={firstPeriod}
				max={today.slice(0, 7)}
				getHref={(at) => periodHref(at ?? period)}
				getStatus={(at) => (closedMonths.includes(at) ? { tone: "neutral", label: "closed", icon: Lock } : undefined)}
				pending={switching}
			/>
		{/snippet}
	</PageHeader>

	{#if problem}
		<div class={CARD_SURFACE}>
			<EmptyState size="inline" character="words" headingLevel={2} title={problem.title} description={problem.description}>
				{#snippet action()}<Button onclick={again}>Try again</Button>{/snippet}
			</EmptyState>
		</div>
	{:else}
		<div class={COLUMNS}>
			<section class={BLOCK} aria-labelledby={month ? `${uid}-answer` : undefined}>
				{#if !month}
					<Skeleton class="w-56" label="Loading {name}" />
					<div class={CARD}>
						<Skeleton class="w-3/4" label={null} />
						<div>
							{#each [2, 2, 1, 2, 1] as lines, i (i)}<div class="py-2.5"><Skeleton {lines} label={null} /></div>{/each}
						</div>
						<Skeleton shape="block" class="h-11 w-full @[30rem]:w-44 @[30rem]:self-end" label={null} />
					</div>
				{:else}
					<!-- It only gets the focus from the script, to be read. -->
					<h2 bind:this={answer} id="{uid}-answer" class={HEADING}>{verdict}</h2>
					{#if refused}
						<!-- Quiet: a refusal is spoken in the dialog, with the heading that takes the focus, or by itself once the dialog was given up. -->
						<Callout role="note" tone="critical" title={refused.act === "close" ? `${name} was not closed` : `${name} was not reopened`} subtitle={refused.message} />
					{/if}
					<div class={CARD}>
						<!-- Over the list the mark and the words stand in the list's own columns. -->
						<div class={["flex", final && !closed && checks.length > 0 ? "gap-3 px-0.5" : "gap-2"]}>
							{#if closed}
								<Lock class="mt-0.5 size-4 shrink-0 text-ink-500" aria-hidden="true" />
							{:else if final}
								<span class="grid h-5.5 shrink-0 place-items-center {checks.length > 0 ? 'w-5.5' : ''}"><CircleCheckBig class="size-4 text-severity-success-text" aria-hidden="true" /></span>
							{/if}
							<p class="min-w-0 text-body text-pretty text-ink-700">{meaning}</p>
						</div>
						{#if month.reopened && !closed}
							<Callout tone="open" title="{month.reopened.by} reopened it on {day(month.reopened.on)}" subtitle={month.reopened.reason} />
						{/if}
						{#if !closed && checks.length > 0}<Checklist items={checks} />{/if}
						{#if whoCloses}<p class="text-meta text-pretty text-ink-500">{whoCloses}</p>{/if}
						{#if laterClosed && mayAct}
							<p class="text-meta text-pretty text-ink-500">Months are reopened from the last one back: {nameOf(laterClosed)} comes first.</p>
						{/if}
						{#if month.state === "closed"}
							<div class={FOOT}>
								{#if reopenable}
									<Button bind:ref={reopenButton} variant="secondary" aria-label="Reopen {name}…" onclick={() => ask("reopen")}>Reopen…</Button>
								{/if}
								<Button href={month.closed.reportHref}>Open the report</Button>
							</div>
						{:else if fix}
							<div class={FOOT}>
								<Button href={fix.fixHref} aria-label={fix.fixLabel ? undefined : `Put it right: ${fix.label}`}>{fix.fixLabel ?? "Put it right"}</Button>
							</div>
						{:else if ready && mayAct}
							<form bind:this={closeForm} method="POST" action={actionOf("close")} onsubmit={send("close")} class={FOOT}>
								<input type="hidden" name="period" value={month.period} />
								<Button bind:ref={closeButton} variant={reviewing ? "secondary" : "primary"} onclick={() => ask("close")}>Close {name}…</Button>
								{#if reviewing}<Button href={month.ledgerHref}>Go to the bookings</Button>{/if}
							</form>
						{/if}
					</div>
				{/if}
			</section>

			<section class="{BLOCK} {FIGURES}" aria-labelledby={month ? `${uid}-figures` : undefined}>
				{#if !month}
					<Skeleton class="w-48" label={null} />
					<div class={FIGURES_CARD}>
						<div class="flex flex-col gap-1">
							<Skeleton lineRole="meta" class="w-20" label={null} />
							<Skeleton shape="block" class="h-10 w-44" label={null} />
						</div>
						<BarList loading aria-label="What came in and went out" items={[1, 2, 3, 4, 5, 6, 7, 8]} getKey={String} getLabel={String} getValue={Number} />
					</div>
				{:else}
					{@const left = large(month.leftCents)}
					<div class="flex items-baseline justify-between gap-4">
						<h2 id="{uid}-figures" class={HEADING}>{final ? `What ${name} came to` : `${name} so far`}</h2>
						<DrillLink class="shrink-0" href={month.ledgerHref}>All bookings</DrillLink>
					</div>
					<div class={FIGURES_CARD}>
						<div class="flex flex-col gap-1">
							<p class="text-meta font-medium text-ink-700">{month.leftCents < 0 ? "More went out than came in" : "Left over"}</p>
							<p class="text-figure-s font-semibold whitespace-nowrap text-ink-900 tabular-nums @[26rem]:text-figure">{left.main}<span class="text-figure-cents">{left.rest}</span></p>
							{#if final && month.before}<Delta value={month.leftCents} previous={month.before.cents} period={month.before.period} measure="amount" format={money} size="sm" />{/if}
							{#if month.flows.length > 0}
								<dl class="flex flex-wrap gap-x-6 gap-y-1 pt-1 text-meta tabular-nums">
									<div class="flex gap-1.5"><dt class="text-ink-500">Came in</dt><dd class="font-medium text-ink-700">{money(cameIn)}</dd></div>
									<div class="flex gap-1.5"><dt class="text-ink-500">Went out</dt><dd class="font-medium text-ink-700">{money(wentOut)}</dd></div>
								</dl>
							{/if}
						</div>
						{#if month.flows.length > 0}
							<BarList aria-label="What came in and went out" items={month.flows} getKey={(flow) => flow.id} getLabel={(flow) => flow.label} getValue={(flow) => flow.cents} format={money} />
						{:else}
							<p class="text-body text-ink-500">No money came in or went out.</p>
						{/if}
					</div>
				{/if}
			</section>

			{#if !month || earlier.length > 0}
				<section class="{BLOCK} {EARLIER}" aria-labelledby={month ? `${uid}-earlier` : undefined}>
					{#if !month}
						<Skeleton class="w-40" label={null} />
						<EntityList label="The months before" loading loadingRows={4} />
					{:else}
						<h2 id="{uid}-earlier" class={HEADING}>The months before</h2>
						<EntityList label="The months before">
							{#each earlier as at (at.period)}
								<EntityRow role="listitem" title={nameOf(at.period)} href={at.href} ariaLabel="Open {nameOf(at.period)}">
									{#snippet meta()}{#if at.closedOn}<span>Closed on {day(at.closedOn)}</span>{:else}<StatusPill tone="warn">Not closed yet</StatusPill>{/if}{/snippet}
									{#snippet trailing()}<Money valueInCents={at.leftCents} />{/snippet}
								</EntityRow>
							{/each}
						</EntityList>
					{/if}
				</section>
			{/if}
		</div>
	{/if}
</PageShell>

<ConfirmDialog
	bind:open={closing}
	severity="warn"
	confirmVariant="primary"
	title="Close {askedName}?"
	consequence="Its figures are fixed and its report is written. A claim that comes in late counts for the month that is open then. You can reopen {askedName}, with a reason."
	confirmLabel="Close {askedName}"
	closeOnConfirm={false}
	pending={pending === "close"}
	error={refused?.act === "close" && refused === shown ? refused.message : undefined}
	onConfirm={() => {
		// On its way out it can still be pressed, over another month.
		if (closing && asked === month?.period) closeForm?.requestSubmit();
	}}
	contentProps={{ returnFocus: () => closeButton ?? land() }}
/>

<Dialog.Root bind:open={reopening}>
	<!-- aurora-check-ignore dialog-unsaved: a reason given up is there again the next time this opens -->
	<Dialog.Content size="sm" pending={pending === "reopen"} dragToDismiss={false} returnFocus={() => reopenButton ?? land()}>
		<Dialog.Header>
			<Dialog.Title>Reopen {askedName}?</Dialog.Title>
			<Dialog.Description>Its figures can change again, and its report no longer counts until the month is closed once more.</Dialog.Description>
		</Dialog.Header>
		<Dialog.Body>
			<div class="flex flex-col gap-stack">
				{#if refused?.act === "reopen" && refused === shown}<Callout tone="critical" title="{askedName} was not reopened" subtitle={refused.message} />{/if}
				<form id="{uid}-reopen" method="POST" action={actionOf("reopen")} novalidate onsubmit={send("reopen")}>
					<input type="hidden" name="period" value={asked} />
					<Field.Root for="{uid}-reason" name="reason" required description="Everyone who works on the month reads this." error={reasonMissing && !reason.trim() ? "Say why it has to be open again." : undefined}>
						<Field.Label>Why does it have to be open again?</Field.Label>
						<Textarea bind:value={reason} rows={3} />
					</Field.Root>
				</form>
			</div>
		</Dialog.Body>
		<Dialog.Footer>
			<Dialog.Close data-dialog-cancel>
				{#snippet child({ props })}<Button {...props} variant="ghost">Cancel</Button>{/snippet}
			</Dialog.Close>
			<Button type="submit" form="{uid}-reopen" pending={pending === "reopen"}>Reopen {askedName}</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

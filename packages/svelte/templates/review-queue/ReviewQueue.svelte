<!--
	Deciding on one record after the other: the claim in front with its evidence,
	what it is and who gets the money, and the decision. A decision brings the
	next claim into the same place; what was decided last stays in one line under
	its head, with the way to take it back.

	The screen fetches nothing. `claim` is the one in front, `null` at the end of
	the queue. Approving, returning and taking back are plain posts to
	`formActions`, each with the `reference` it is about: the route decides, and
	answers with the next claim.
-->
<script lang="ts" module>
	export type QueueClaim = {
		reference: string;
		what: string;
		/** Integer minor units (cents). */
		amountCents: number;
		/** ISO date the expense was paid, `YYYY-MM-DD`. */
		date: string;
		/** ISO instant the claim came in. */
		sentAt: string;
		category?: string;
		/** What the claimant wrote with the claim. */
		note?: string;
		claimant: { name: string; iban: string };
		/** The evidence; `previewUrl` is a picture of it, whatever the file is. */
		receipt: { name: string; href: string; previewUrl?: string; alt?: string } | null;
		/** What the app noticed and a person should weigh, each with the place to look. */
		notices?: { title: string; detail?: string; href?: string; linkLabel?: string }[];
		/** The claim's own page: its history, and everything that is no decision. */
		href: string;
	};

	/** The decision taken just before this claim. */
	export type LastDecision = {
		reference: string;
		what: string;
		kind: "approved" | "returned" | "later";
		/** Who it went back to; for `returned`. */
		to?: string;
		href: string;
	};

	/** What this round came to; shown at its end. */
	export type Tally = { approved: number; approvedCents: number; returned: number; later: number };

	/**
	 * A decision the server refused. `reference` is the claim it was about, which need not be the one in front any more:
	 * the answer may already carry the next one, and a decision can be taken back in vain. The message names the claim
	 * then. `stale`: somebody else decided it meanwhile, so nothing but going on is left for that claim.
	 */
	export type QueueRefusal = { ok: false; reference: string; message: string; reason?: string; stale?: boolean };
</script>

<script lang="ts">
	import { tick, untrack } from "svelte";
	import { announce } from "@aurora/svelte/a11y";
	import { Button } from "@aurora/svelte/button";
	import { Callout } from "@aurora/svelte/callout";
	import { CARD_SURFACE } from "@aurora/svelte/classes";
	import { useAurora } from "@aurora/svelte/context";
	import { formatInstant } from "@aurora/svelte/date";
	import * as Dialog from "@aurora/svelte/dialog";
	import { DrillLink } from "@aurora/svelte/drill-link";
	import { EmptyState } from "@aurora/svelte/empty-state";
	import { EntityList, EntityRow } from "@aurora/svelte/entity-row";
	import { FactsTable, type FactRow } from "@aurora/svelte/facts-table";
	import * as Field from "@aurora/svelte/field";
	import { formatIban } from "@aurora/svelte/iban-field";
	import { IdChip } from "@aurora/svelte/id-chip";
	import { formatCount } from "@aurora/svelte/list-query";
	import { formatMoney, Money } from "@aurora/svelte/money-display";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { Skeleton } from "@aurora/svelte/skeleton";
	import { StickyActionBar } from "@aurora/svelte/sticky-action-bar";
	import { Textarea } from "@aurora/svelte/textarea";
	import { Tooltip } from "@aurora/svelte/tooltip";
	import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
	import FileText from "@lucide/svelte/icons/file-text";

	let {
		claim,
		position,
		total,
		next = [],
		last = null,
		tally,
		loading = false,
		problem = null,
		form = null,
		pending = null,
		returning = false,
		listHref = "/claims?status=waiting",
		laterHref,
		formActions = { approve: "?/approve", return: "?/return", later: "?/later", undo: "?/undo" },
		onretry,
		ondecide,
	}: {
		/** The claim in front; `null` once the queue is through, or when nothing waits. */
		claim: QueueClaim | null;
		/** Where it stands, from 1. */
		position: number;
		/** How many the queue held when this round began: it stays that number until the round ends. */
		total: number;
		/** The claims after it, in their order; the first few are enough. Shown on a very wide page. */
		next?: { reference: string; what: string; amountCents: number; person: string; href: string }[];
		/** The decision before this one; `null` at the start of a round. */
		last?: LastDecision | null;
		/** What the round came to. */
		tally: Tally;
		loading?: boolean;
		/** The queue could not be loaded. */
		problem?: { title: string; description: string } | null;
		/** A decision the server refused; `null` otherwise. */
		form?: QueueRefusal | null;
		/** The decision on its way. Keep it until the answer stands on the page: no other decision starts before. */
		pending?: "approve" | "return" | "later" | "undo" | null;
		/** The page opens with the dialog that asks for a note: a refused return without its note, or a link that leads there. */
		returning?: boolean;
		/** The list the queue was made from. */
		listHref?: string;
		/** A new round of what was left for later; needed when `tally.later` can be more than 0. */
		laterHref?: string;
		/** Where each decision posts, with the `reference` it is about, so a page left open never decides on another claim. */
		formActions?: { approve: string; return: string; later: string; undo: string };
		/** Load the queue again after it failed. Without it the page is loaded again. */
		onretry?: () => void;
		/** A decision is about to be posted; `event.preventDefault()` takes it over. */
		ondecide?: (kind: "approve" | "return" | "later" | "undo", event: SubmitEvent) => void;
	} = $props();

	const uid = $props.id();
	const reasonId = `${uid}-reason`;
	const aurora = useAurora();

	/**
	 * The evidence and, from 60rem of page width, a column of 22rem with the decision and the facts. From 96rem the
	 * claims that come next stand beside them, as long as there are any. The action bar names the first of the two widths
	 * as well.
	 */
	const columns = $derived([
		"grid gap-x-10 gap-y-8 @[60rem]:grid-cols-[minmax(0,1fr)_22rem] @[60rem]:grid-rows-[auto_1fr] @[60rem]:gap-y-stack-loose",
		(loading || next.length > 0) && "@[96rem]:grid-cols-[minmax(0,1fr)_24rem_24rem]",
	]);
	/** Where the parts stand from 60rem on, in the claim and in its outline: the decision over the facts. */
	const DECISION = "@[60rem]:col-start-2 @[60rem]:row-start-1";
	const FACTS = "@[60rem]:col-start-2 @[60rem]:row-start-2";
	const NEXT = "hidden @[96rem]:col-start-3 @[96rem]:row-span-2 @[96rem]:row-start-1 @[96rem]:flex";
	const BLOCK = "flex min-w-0 flex-col gap-stack";
	const HEADING = "text-title-s font-semibold text-ink-900";

	const day = (value: string) =>
		formatInstant(value, { locale: aurora.locale, timeZone: aurora.timeZone, hourCycle: aurora.hourCycle, dateStyle: "long", timeStyle: null });
	const money = (cents: number) => formatMoney(cents, "auto", { locale: aurora.locale, currency: aurora.currency });
	const number = (value: number) => formatCount(value, aurora.locale);
	/** `gap`: the space inside, one that does not break where the words run on in a sentence. */
	const claims = (count: number, gap = " ") => `${number(count)}${gap}${count === 1 ? "claim" : "claims"}`;

	const facts = $derived<FactRow[]>(
		claim
			? [
					{ label: "Expense date", value: day(claim.date), variant: "date" },
					...(claim.category ? [{ label: "Category", value: claim.category }] : []),
					// A long name stands under its label, where it would break into pieces beside it.
					{ label: "Pay to", value: claim.claimant.name, block: claim.claimant.name.length > 24 ? "auto" : false },
					{ label: "IBAN", value: formatIban(claim.claimant.iban), variant: "iban" as const },
					...(claim.note ? [{ label: "Note", value: claim.note, block: true }] : []),
				]
			: [],
	);

	/** What the round came to, in one sentence. What was left for later is the heading's. */
	const result = $derived(
		[
			tally.approved > 0 ? `${claims(tally.approved, "\u00a0")} approved (${money(tally.approvedCents)})` : "",
			tally.returned > 0 ? `${claims(tally.returned, "\u00a0")} returned` : "",
		]
			.filter(Boolean)
			.join(", "),
	);
	const worked = $derived(tally.approved + tally.returned + tally.later > 0);

	const SAID = { approved: "Approved", returned: "Returned", later: "Left for later" } as const;

	/** The refusal of the claim in front, and one that is about another claim: that one says so and leaves this one alone. */
	const refusal = $derived(form && claim && form.reference === claim.reference ? form : null);
	const elsewhere = $derived(form && !refusal ? form : null);
	const decides = $derived(claim !== null && !refusal?.stale);
	// A refused return is said in the dialog while it is open: the page's own notice is behind it.
	const returnRefused = $derived(refusal !== null && !refusal.stale && (returning || refusal.reason !== undefined));

	let returnOpen = $state(untrack(() => decides && (returning || refusal?.reason !== undefined)));
	/** Whom the open dialog writes to: it keeps its claim while it closes, whatever stands behind it by then. */
	let asked = $state.raw(untrack(() => claim));
	let reason = $state(untrack(() => refusal?.reason ?? ""));
	let reasonMissing = $state(false);

	type Act = "approve" | "return" | "later" | "undo" | "again";
	/** What the reader did, until the answer has come: only then is a change on the page theirs. */
	let acted: Act | null = null;
	/** A post the app did not take over is loading the next page: this one takes no other. */
	let leaving = false;
	/** When the claim in front came. A press right after that was meant for the one before it. */
	let arrived = Number.NEGATIVE_INFINITY;
	const BEFORE_ANYONE_CAN_HAVE_READ_IT_MS = 500;
	const tooSoon = () => pending !== null || leaving || performance.now() - arrived < BEFORE_ANYONE_CAN_HAVE_READ_IT_MS;

	let shell = $state<HTMLElement | null>(null);
	let refusalBox = $state<HTMLElement>();
	/** The page's heading, ready to take the focus: the claim's name, or what stands in its place at the end. */
	function heading() {
		const title = shell?.querySelector<HTMLElement>("h1") ?? null;
		if (title) title.tabIndex = -1;
		return title;
	}
	/** The next claim is read from its top, by eye and by screen reader, whatever scrolls the page; `words` are said after its name. */
	function land(words: string) {
		const title = heading();
		title?.focus({ preventScroll: true });
		title?.scrollIntoView({ block: "center" });
		if (words) announce(words, { from: title });
		return title;
	}
	/** What is said once the closing dialog has let go of the focus. */
	let said = "";

	/** What stands on the page: a claim by its reference, a failure by its object, `null` at the end. */
	let shown: string | object | null | undefined;
	let heard: QueueRefusal | null = null;
	$effect(() => {
		if (loading) return;
		const here = problem ?? claim?.reference ?? null;
		const was = shown;
		const news = form !== null && form !== heard;
		shown = here;
		heard = form;
		const inDialog = untrack(() => returnOpen);
		// Somebody else was faster: the dialog has nothing left to ask.
		if (!decides) returnOpen = false;
		if (was === undefined) return;
		if (was === here) {
			if (!news || !acted) return;
			acted = null;
			// The claim stays, and so does the place on the page: the refusal has to come into sight. Where the buttons went
			// with it, the heading takes the focus. A refused return is said in its dialog.
			if (form?.stale && refusal && !inDialog) heading()?.focus({ preventScroll: true });
			refusalBox?.scrollIntoView({ block: "nearest" });
			return;
		}
		// A note belongs to one claim: the next one starts without it, and without the dialog.
		returnOpen = false;
		reason = "";
		reasonMissing = false;
		arrived = performance.now();
		if (!acted) return;
		const words = [
			// The new name is read with the focus; that the decision went through stands in the line under it.
			last && last.reference === was ? `${SAID[last.kind]}: ${last.what}.` : "",
			here === null && result ? `${result}.` : "",
			problem ? problem.description : "",
		]
			.filter(Boolean)
			.join(" ");
		acted = null;
		if (inDialog) said = words;
		else land(words);
	});
	// A decision whose save ended without any answer is over: a change that comes later is not the reader's.
	let wasPending = untrack(() => pending !== null);
	$effect(() => {
		const ended = wasPending && pending === null;
		wasPending = pending !== null;
		if (ended) void tick().then(() => (acted = null));
	});

	/** Posts one decision, or stops it: one at a time, and none on a claim nobody can have read yet. */
	function post(kind: Exclude<Act, "again">, event: SubmitEvent) {
		if (tooSoon()) {
			event.preventDefault();
			return;
		}
		acted = kind;
		ondecide?.(kind, event);
		// After every other listener has had its say.
		setTimeout(() => {
			if (event.defaultPrevented) return;
			leaving = true;
			// Whoever stopped the page from loading can decide again.
			setTimeout(() => (leaving = false), 10_000);
		});
	}
	const send = (kind: "approve" | "later" | "undo") => (event: SubmitEvent) => post(kind, event);

	function openReturn() {
		// Each opening starts without the complaint about the last one; the note typed so far stays.
		reasonMissing = false;
		asked = claim;
		returnOpen = true;
	}
	function sendBack(event: SubmitEvent) {
		if (pending === null && !reason.trim()) {
			event.preventDefault();
			reasonMissing = true;
			document.getElementById(reasonId)?.focus();
			return;
		}
		post("return", event);
	}

	let approval = $state<HTMLFormElement>();
	let sending = $state<HTMLFormElement>();
	/** Command or Ctrl with Enter, and nothing else held: once per press, not while the key repeats. */
	const goes = (event: KeyboardEvent) =>
		event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && !event.repeat && !event.defaultPrevented;
	/** The lit button's key: on that button and wherever nothing else answers to Enter. A link opens and any other button is pressed as ever. */
	function onkeydown(event: KeyboardEvent) {
		if (!goes(event) || !approval || returnOpen) return;
		const on = event.target instanceof Element ? event.target : null;
		if (on && !approval.contains(on) && on.closest("a, button, input, textarea, select, [contenteditable], [role=dialog], [role=alertdialog], [role=menu]")) return;
		event.preventDefault();
		approval.requestSubmit();
	}
	/** In the note, where Enter starts a new line, the same keys send it. */
	function noteKeys(event: KeyboardEvent) {
		if (!goes(event)) return;
		event.preventDefault();
		sending?.requestSubmit();
	}

	// Without a handler of the app's: the page's own address, fetched afresh, without the mark a form action
	// left in its query. Not a reload, which after a post would offer to send that decision again.
	function again() {
		acted = "again";
		// Whatever comes now is an answer to this press, the same failure once more included.
		shown = {};
		if (onretry) {
			onretry();
			return;
		}
		const kept = [...new URLSearchParams(location.search)].filter(([key]) => !key.startsWith("/"));
		const query = new URLSearchParams(kept).toString();
		location.assign(location.origin + location.pathname + (query ? `?${query}` : ""));
	}

	const back = $derived({ href: listHref, label: "Claims" });
</script>

<!-- Back from the next page, out of the browser's store: this one decides again. -->
<svelte:window {onkeydown} onpageshow={() => (leaving = false)} />

<!-- The claim a post is about: a page left open must not decide on whatever stands in front by then. -->
{#snippet about(reference: string)}<input type="hidden" name="reference" value={reference} />{/snippet}

{#snippet lastLine()}
	{#if last}
		<!-- Quiet on purpose: it is over, and the claim below is what counts. -->
		<Callout compact tone="neutral" role="note" title={SAID[last.kind]} subtitle={last.kind === "returned" && last.to ? `${last.what}, to ${last.to}` : last.what}>
			{#snippet actions()}
				{#if last.kind === "returned"}
					<!-- The note is on its way to the claimant: there is nothing to take back, only to look at. -->
					<Button size="sm" variant="ghost" href={last.href} aria-label="Open {last.what}">Open</Button>
				{:else}
					<form method="POST" action={formActions.undo} onsubmit={send("undo")}>
						{@render about(last.reference)}
						<Button type="submit" size="sm" variant="ghost" pending={pending === "undo"} aria-label="Take back: {last.what}">Take back</Button>
					</form>
				{/if}
			{/snippet}
		</Callout>
	{/if}
{/snippet}

<!-- About a claim that is not in front: decided before, or taken back in vain. Its message names it. -->
{#snippet other()}
	{#if elsewhere}<div bind:this={refusalBox} class="scroll-my-4"><Callout tone="critical" title="That did not go through" subtitle={elsewhere.message} /></div>{/if}
{/snippet}

<PageShell width="wide" bind:ref={shell}>
	{#if loading}
		<h1 class="sr-only">Review claims</h1>
		<PageHeader {back}>
			{#snippet trailing()}<Skeleton shape="block" class="h-7.5 w-64" label="Loading the next claim" />{/snippet}
			{#snippet figure()}<Skeleton shape="block" class="h-7.5 w-20" label={null} />{/snippet}
			{#snippet meta()}<Skeleton lineRole="meta" class="w-48" label={null} />{/snippet}
		</PageHeader>
		<div class={columns}>
			<div class="{BLOCK} @[60rem]:row-span-2">
				<Skeleton class="w-24" label={null} />
				<div class="{CARD_SURFACE} p-(--card-pad)"><Skeleton shape="block" class="h-104 w-full" label={null} /></div>
			</div>
			<!-- The pinned foot comes with the claim; where the decision has its own column, its place is held. -->
			<div class="hidden h-fit grid-cols-3 gap-3 @[60rem]:grid {DECISION}">
				{#each { length: 3 } as _, i (i)}<Skeleton shape="block" class="h-11" label={null} />{/each}
			</div>
			{#each [{ at: FACTS, rows: 5 }, { at: NEXT, rows: 4 }] as { at, rows } (at)}
				<div class="{BLOCK} {at}">
					<Skeleton class="w-24" label={null} />
					<div class="{CARD_SURFACE} px-(--card-pad) py-2">
						{#each { length: rows } as _, i (i)}<div class="py-2.5"><Skeleton label={null} /></div>{/each}
					</div>
				</div>
			{/each}
		</div>
	{:else if problem}
		<PageHeader {back} />
		<EmptyState character="words" headingLevel={1} title={problem.title} description={problem.description}>
			{#snippet action()}<Button onclick={again}>Try again</Button>{/snippet}
		</EmptyState>
	{:else if !claim}
		<!-- Through: what the round came to, and the one way on. Without a round there was nothing to decide. -->
		<PageHeader {back} />
		<div class="flex flex-col gap-stack-loose">
			{#if last || elsewhere}<div class="flex flex-col gap-stack">{@render other()}{@render lastLine()}</div>{/if}
			{#if worked}
				<EmptyState
					character="words"
					headingLevel={1}
					title={tally.later > 0 ? `${claims(tally.later)} left for later` : "Every claim has an answer"}
					description={result ? `${result}.` : undefined}
				>
					{#snippet action()}
						{#if tally.later > 0 && laterHref}<Button href={laterHref}>Decide on {tally.later === 1 ? "it" : "them"} now</Button>{/if}
						<Button variant="secondary" href={listHref}>Back to all claims</Button>
					{/snippet}
				</EmptyState>
			{:else}
				<EmptyState character="words" headingLevel={1} title="No claim waits for a decision" description="The next one that comes in starts a new round.">
					{#snippet action()}<Button variant="secondary" href={listHref}>Back to all claims</Button>{/snippet}
				</EmptyState>
			{/if}
		</div>
	{:else}
		<PageHeader title={claim.what} {back}>
			{#snippet figure()}<Money valueInCents={claim.amountCents} class="font-semibold" />{/snippet}
			{#snippet meta()}
				<!-- Where one stands comes first: it is the one fact that changes with every press. -->
				<span class="flex flex-wrap items-center gap-x-3 gap-y-1">
					<span class="font-medium text-ink-900 tabular-nums">{number(position)} of {number(total)}</span>
					<IdChip value={claim.reference} />
					<span>{claim.claimant.name} · sent {day(claim.sentAt)}</span>
				</span>
			{/snippet}
		</PageHeader>

		<div class={columns}>
			<div class="flex min-w-0 flex-col gap-8 @[60rem]:row-span-2">
				{#if last || form || claim.notices?.length}
					<div class="flex flex-col gap-stack">
						{@render lastLine()}
						{@render other()}
						{#if refusal && !(returnRefused && returnOpen)}
							<div bind:this={refusalBox} class="scroll-my-4">
								{#if refusal.stale}
									<Callout tone="critical" title="This claim already has an answer" subtitle={refusal.message}>
										{#snippet actions()}
											<form method="POST" action={formActions.later} onsubmit={send("later")}>
												{@render about(claim.reference)}
												<Button type="submit" size="sm" variant="secondary" pending={pending === "later"}>Go on to the next</Button>
											</form>
										{/snippet}
									</Callout>
								{:else}
									<Callout tone="critical" title="That did not go through" subtitle={refusal.message} />
								{/if}
							</div>
						{/if}
						{#each claim.notices ?? [] as notice (notice.title)}
							<Callout tone="warn" role="note" title={notice.title} subtitle={notice.detail}>
								{#snippet actions()}
									{#if notice.href}<Button size="sm" variant="secondary" href={notice.href}>{notice.linkLabel ?? "Have a look"}</Button>{/if}
								{/snippet}
							</Callout>
						{/each}
					</div>
				{/if}

				<section class={BLOCK} aria-labelledby="{uid}-receipt">
					<h2 id="{uid}-receipt" class={HEADING}>Receipt</h2>
					{#if claim.receipt}
						{@const { previewUrl, alt, name, href } = claim.receipt}
						<!-- One link: the whole receipt, never cut, with the file it opens under it. A total outside the frame is what a
						     reviewer sends back. Without a picture the file's line stands alone. -->
						<a {href} class="{CARD_SURFACE} flex flex-col overflow-clip focus-visible:focus-ring">
							{#if previewUrl}
								<span class="grid place-items-center bg-muted p-(--card-pad)">
									<img src={previewUrl} alt={alt ?? name} class="max-h-[60svh] w-auto max-w-full object-contain @[60rem]:max-h-[70svh]" />
								</span>
							{/if}
							<span class="flex items-center gap-3 px-(--card-pad) py-3">
								{#if !previewUrl}<FileText class="size-5 shrink-0 text-ink-500" aria-hidden="true" />{/if}
								<span class="min-w-0 flex-1 text-body font-medium wrap-anywhere text-ink-900"><span class="sr-only">Open </span>{name}</span>
								<ArrowUpRight class="icon-sm shrink-0 text-ink-500" aria-hidden="true" />
							</span>
						</a>
					{:else}
						<p class="text-body text-ink-700">No receipt came with this claim.</p>
					{/if}
				</section>
			</div>

			<section class="{BLOCK} {decides ? FACTS : DECISION}" aria-labelledby="{uid}-facts">
				<div class="flex items-baseline justify-between gap-4">
					<h2 id="{uid}-facts" class={HEADING}>The claim</h2>
					<DrillLink href={claim.href}>History</DrillLink>
				</div>
				<div class="{CARD_SURFACE} px-(--card-pad) py-2"><FactsTable rows={facts} /></div>
			</section>

			{#if next.length > 0}
				<!-- Only where a third column has room: below that it would push the claim in front away. -->
				<aside class="{BLOCK} {NEXT}" aria-labelledby="{uid}-next">
					<h2 id="{uid}-next" class={HEADING}>Next in line</h2>
					<EntityList label="Next in line">
						{#each next as coming (coming.reference)}
							<EntityRow role="listitem" title={coming.what} href={coming.href} ariaLabel="Open {coming.what}, {coming.reference}">
								{#snippet meta()}<span>{coming.person}</span>{/snippet}
								{#snippet trailing()}<Money valueInCents={coming.amountCents} />{/snippet}
							</EntityRow>
						{/each}
					</EntityList>
				</aside>
			{/if}

			{#if decides}
				<!-- Last in the document: the page's pinned foot, until its own column appears and it stands there. -->
				<div class={DECISION}>
					<StickyActionBar desktop="static" staticFrom="@60rem" reserve>
						<!-- The buttons belong to one claim: with the next one they are new, so nothing hands the focus back to an old press. -->
						{#key claim.reference}
							<div class="grid grid-cols-[auto_1fr_1fr] gap-3 md:flex md:justify-end @[60rem]:grid">
								<form method="POST" action={formActions.later} onsubmit={send("later")} class="grid">
									{@render about(claim.reference)}
									<Button type="submit" variant="ghost" pending={pending === "later"}>Later</Button>
								</form>
								<Button variant="secondary" disabled={pending !== null} onclick={openReturn}>Return</Button>
								<form bind:this={approval} method="POST" action={formActions.approve} onsubmit={send("approve")} class="grid">
									{@render about(claim.reference)}
									<Tooltip label="Approve and go on" shortcut={["mod", "enter"]}>
										{#snippet child({ props })}<Button {...props} type="submit" pending={pending === "approve"}>Approve</Button>{/snippet}
									</Tooltip>
								</form>
							</div>
						{/key}
					</StickyActionBar>
				</div>
			{/if}
		</div>
	{/if}
</PageShell>

<!-- Outside the page's own states: a dialog that closes while the next claim comes still hands on the focus. -->
<Dialog.Root bind:open={returnOpen}>
	<Dialog.Content size="sm" pending={pending === "return"} dragToDismiss={false} returnFocus={() => {
		const words = said;
		said = "";
		return land(words);
	}}>
		<Dialog.Header>
			<Dialog.Title>Return this claim?</Dialog.Title>
			<Dialog.Description>{asked?.claimant.name.split(" ")[0]} gets your note by email and can send the claim again.</Dialog.Description>
		</Dialog.Header>
		<Dialog.Body>
			<div class="flex flex-col gap-stack">
				{#if returnRefused && refusal}<Callout tone="critical" title="That did not go through" subtitle={refusal.message} />{/if}
				<form bind:this={sending} id="{uid}-return" method="POST" action={formActions.return} novalidate onsubmit={sendBack}>
					{@render about(asked?.reference ?? "")}
					<Field.Root for={reasonId} name="reason" required error={reasonMissing && !reason.trim() ? "Say what needs to change." : undefined}>
						<Field.Label>What needs to change?</Field.Label>
						<Textarea bind:value={reason} rows={3} onkeydown={noteKeys} />
					</Field.Root>
				</form>
			</div>
		</Dialog.Body>
		<Dialog.Footer>
			<Dialog.Close data-dialog-cancel>
				{#snippet child({ props })}<Button {...props} variant="ghost">Cancel</Button>{/snippet}
			</Dialog.Close>
			<Button type="submit" form="{uid}-return" pending={pending === "return"}>Return and go on</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

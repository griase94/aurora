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

	/** A decision the server refused. `stale`: somebody else decided meanwhile, and only going on is left. */
	export type QueueRefusal = { ok: false; message: string; reason?: string; stale?: boolean };
</script>

<script lang="ts">
	import { untrack } from "svelte";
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
		/** How many the queue held when this round began: it does not shrink while someone works. */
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
		/** The decision on its way. */
		pending?: "approve" | "return" | "later" | "undo" | null;
		/** The refusal in `form` is a return's: the page opens with the dialog showing. */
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
	 * claims that come next stand beside them. The action bar names the first of the two widths as well.
	 */
	const COLUMNS =
		"grid gap-x-10 gap-y-8 @[60rem]:grid-cols-[minmax(0,1fr)_22rem] @[60rem]:grid-rows-[auto_1fr] @[60rem]:gap-y-stack-loose @[96rem]:grid-cols-[minmax(0,1fr)_24rem_24rem]";
	const BLOCK = "flex min-w-0 flex-col gap-stack";
	const HEADING = "text-title-s font-semibold text-ink-900";

	const day = (value: string) =>
		formatInstant(value, { locale: aurora.locale, timeZone: aurora.timeZone, hourCycle: aurora.hourCycle, dateStyle: "long", timeStyle: null });
	const money = (cents: number) => formatMoney(cents, "auto", { locale: aurora.locale, currency: aurora.currency });
	const number = (value: number) => formatCount(value, aurora.locale);
	/** `gap`: the space inside, one that does not break where the words run on in a sentence. */
	const claims = (count: number, gap = " ") => `${number(count)}${gap}${count === 1 ? "claim" : "claims"}`;

	const firstName = $derived(claim?.claimant.name.split(" ")[0] ?? "");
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

	/** What the round came to, in one sentence. */
	const result = $derived(
		[
			tally.approved > 0 ? `${claims(tally.approved, "\u00a0")} approved (${money(tally.approvedCents)})` : "",
			tally.returned > 0 ? `${claims(tally.returned, "\u00a0")} returned` : "",
			tally.later > 0 ? `${claims(tally.later, "\u00a0")} left for later` : "",
		]
			.filter(Boolean)
			.join(", "),
	);

	const SAID = { approved: "Approved", returned: "Returned", later: "Left for later" } as const;

	const decides = $derived(claim !== null && !form?.stale);
	const returnRefused = $derived(form !== null && !form.stale && (returning || form.reason !== undefined));

	let returnOpen = $state(untrack(() => returnRefused));
	let reason = $state(untrack(() => form?.reason ?? ""));
	let reasonMissing = $state(false);

	let head = $state<HTMLElement | null>(null);
	let refusal = $state<HTMLElement>();
	type Act = "approve" | "return" | "later" | "undo";
	/** What the reader decided, until the answer has come. */
	let acted: Act | null = null;
	/** The reader's own decision was the last one: the end says so aloud. */
	let through = $state(false);
	let shown: string | null | undefined;
	let refused: QueueRefusal | null = null;
	$effect(() => {
		if (loading) return;
		const here = claim?.reference ?? null;
		const was = shown;
		const news = form !== null && form !== refused;
		shown = here;
		refused = form;
		// Somebody else was faster: the dialog has nothing left to ask.
		if (!decides) returnOpen = false;
		if (was === undefined) return;
		if (was === here) {
			if (!news || !acted) return;
			acted = null;
			// The claim stays, and so does the place on the page: the refusal has to come into sight. Where the buttons went
			// with it, the heading takes the focus. A refused return is said in its dialog.
			if (form?.stale) heading()?.focus({ preventScroll: true });
			refusal?.scrollIntoView({ block: "nearest" });
			return;
		}
		// A note belongs to one claim: the next one starts without it, and without the dialog.
		returnOpen = false;
		reason = "";
		reasonMissing = false;
		through = acted !== null && here === null;
		// The decision brought another claim: it is read from its top, by eye and by screen reader, whatever scrolls the page.
		if (acted) {
			const title = heading();
			title?.focus({ preventScroll: true });
			title?.scrollIntoView({ block: "center" });
			// The name of the new one is read with the focus; that the decision went through stands in the line under it.
			if (here !== null && last && acted !== "undo") announce(`${SAID[last.kind]}: ${last.what}`);
		}
		acted = null;
	});
	function heading() {
		const title = head?.querySelector<HTMLElement>("h1") ?? null;
		if (title) title.tabIndex = -1;
		return title;
	}

	function send(kind: Exclude<Act, "return">) {
		return (event: SubmitEvent) => {
			// One decision at a time: a second press must not reach the claim that comes next.
			if (pending) {
				event.preventDefault();
				return;
			}
			acted = kind;
			ondecide?.(kind, event);
		};
	}
	function openReturn() {
		// Each opening starts without the complaint about the last one; the note typed so far stays.
		reasonMissing = false;
		returnOpen = true;
	}
	function sendBack(event: SubmitEvent) {
		if (pending) {
			event.preventDefault();
			return;
		}
		if (!reason.trim()) {
			event.preventDefault();
			reasonMissing = true;
			document.getElementById(reasonId)?.focus();
			return;
		}
		acted = "return";
		ondecide?.("return", event);
	}

	let approval = $state<HTMLFormElement>();
	let sending = $state<HTMLFormElement>();
	/** Command or Ctrl with Enter, and nothing else held: once per press, not while the key repeats. */
	const goes = (event: KeyboardEvent) =>
		event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && !event.repeat && !event.defaultPrevented;
	/** The lit button's key, wherever nothing else answers to Enter: a link opens and a button is pressed as ever. */
	function onkeydown(event: KeyboardEvent) {
		if (!goes(event) || !approval || returnOpen) return;
		if (event.target instanceof Element && event.target.closest("a, button, input, textarea, select, [contenteditable], [role=dialog], [role=menu]")) return;
		event.preventDefault();
		approval.requestSubmit();
	}
	/** In the note, where Enter starts a new line, the same keys send it. */
	function noteKeys(event: KeyboardEvent) {
		if (!goes(event)) return;
		event.preventDefault();
		sending?.requestSubmit();
	}

	/** A failure after the reader's own try is news; the one the page arrived with is not. */
	let retried = $state<"asked" | "away">();
	$effect(() => {
		if (!problem && retried) retried = loading ? "away" : undefined;
	});
	function again() {
		retried = "asked";
		if (onretry) onretry();
		else location.reload();
	}

	const back = $derived({ href: listHref, label: "Claims" });
</script>

<svelte:window {onkeydown} />

<!-- The claim a post is about: a page left open must not decide on whatever stands in front by then. -->
{#snippet about(reference: string)}<input type="hidden" name="reference" value={reference} />{/snippet}

{#snippet lastLine()}
	{#if last}
		<!-- Quiet on purpose: it is over, and the claim below is what counts. -->
		<Callout compact tone="neutral" title={SAID[last.kind]} subtitle={last.kind === "returned" && last.to ? `${last.what}, to ${last.to}` : last.what}>
			{#snippet actions()}
				{#if last.kind === "returned"}
					<!-- The note is on its way to the claimant: there is nothing to take back, only to look at. -->
					<Button size="sm" variant="ghost" href={last.href}>Open</Button>
				{:else}
					<form method="POST" action={formActions.undo} onsubmit={send("undo")}>
						{@render about(last.reference)}
						<Button type="submit" size="sm" variant="ghost" pending={pending === "undo"}>Take back</Button>
					</form>
				{/if}
			{/snippet}
		</Callout>
	{/if}
{/snippet}

<PageShell width="wide">
	{#if loading}
		<h1 class="sr-only">Review claims</h1>
		<PageHeader {back}>
			{#snippet trailing()}<Skeleton shape="block" class="h-7.5 w-64" label="Loading the next claim" />{/snippet}
			{#snippet figure()}<Skeleton shape="block" class="h-7.5 w-20" label={null} />{/snippet}
			{#snippet meta()}<Skeleton lineRole="meta" class="w-48" label={null} />{/snippet}
		</PageHeader>
		<div class={COLUMNS}>
			<div class="{BLOCK} @[60rem]:row-span-2">
				<Skeleton class="w-24" label={null} />
				<div class="{CARD_SURFACE} p-(--card-pad)"><Skeleton shape="block" class="h-104 w-full" label={null} /></div>
			</div>
			<!-- The pinned foot comes with the claim; where the decision has its own column, its place is held. -->
			<div class="hidden grid-cols-3 gap-3 @[60rem]:grid">
				{#each { length: 3 } as _, i (i)}<Skeleton shape="block" class="h-11" label={null} />{/each}
			</div>
			<div class={BLOCK}>
				<Skeleton class="w-24" label={null} />
				<div class="{CARD_SURFACE} px-(--card-pad) py-2">
					{#each { length: 5 } as _, i (i)}<div class="py-2.5"><Skeleton label={null} /></div>{/each}
				</div>
			</div>
		</div>
	{:else if problem}
		<PageHeader {back} />
		<EmptyState character="words" headingLevel={1} live={retried === "away"} title={problem.title} description={problem.description}>
			{#snippet action()}<Button onclick={again}>Try again</Button>{/snippet}
		</EmptyState>
	{:else if !claim}
		<!-- Through: what the round came to, and the one way on. Without a round there was nothing to decide. -->
		<PageHeader {back} />
		<div class="flex flex-col gap-stack-loose">
			{@render lastLine()}
			{#if result}
				<EmptyState character="words" headingLevel={1} live={through} title={tally.later > 0 ? "That was the last new one" : "Every claim has an answer"} description="{result}.">
					{#snippet action()}
						{#if tally.later > 0 && laterHref}
							<Button href={laterHref}>Decide on {claims(tally.later)}</Button>
							<Button variant="secondary" href={listHref}>Back to all claims</Button>
						{:else}
							<Button variant="secondary" href={listHref}>Back to all claims</Button>
						{/if}
					{/snippet}
				</EmptyState>
			{:else}
				<EmptyState character="words" headingLevel={1} title="No claim waits for a decision" description="The next one that comes in starts a new round.">
					{#snippet action()}<Button variant="secondary" href={listHref}>Back to all claims</Button>{/snippet}
				</EmptyState>
			{/if}
		</div>
	{:else}
		<PageHeader bind:ref={head} title={claim.what} {back}>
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

		<div class={COLUMNS}>
			<div class="flex min-w-0 flex-col gap-8 @[60rem]:row-span-2">
				{#if last || form || claim.notices?.length}
					<div class="flex flex-col gap-stack">
						{@render lastLine()}
						{#if form && !(returnRefused && returnOpen)}
							<div bind:this={refusal} class="scroll-my-4">
								{#if form.stale}
									<Callout tone="critical" title="This claim already has an answer" subtitle={form.message}>
										{#snippet actions()}
											<form method="POST" action={formActions.later} onsubmit={send("later")}>
												{@render about(claim.reference)}
												<Button type="submit" size="sm" variant="secondary" pending={pending === "later"}>Go on to the next</Button>
											</form>
										{/snippet}
									</Callout>
								{:else}
									<Callout tone="critical" title="That did not go through" subtitle={form.message} />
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

			<section class="{BLOCK} @[60rem]:col-start-2 {decides ? '@[60rem]:row-start-2' : ''}" aria-labelledby="{uid}-facts">
				<div class="flex items-baseline justify-between gap-4">
					<h2 id="{uid}-facts" class={HEADING}>The claim</h2>
					<DrillLink href={claim.href}>History</DrillLink>
				</div>
				<div class="{CARD_SURFACE} px-(--card-pad) py-2"><FactsTable rows={facts} /></div>
			</section>

			{#if next.length > 0}
				<!-- Only where a third column has room: below that it would push the claim in front away. -->
				<aside class="{BLOCK} hidden @[96rem]:col-start-3 @[96rem]:row-span-2 @[96rem]:row-start-1 @[96rem]:flex" aria-labelledby="{uid}-next">
					<h2 id="{uid}-next" class={HEADING}>Next in line</h2>
					<EntityList label="Next in line">
						{#each next as after (after.reference)}
							<EntityRow role="listitem" title={after.what} href={after.href} ariaLabel="Open {after.what}, {after.reference}">
								{#snippet meta()}<span>{after.person}</span>{/snippet}
								{#snippet trailing()}<Money valueInCents={after.amountCents} />{/snippet}
							</EntityRow>
						{/each}
					</EntityList>
				</aside>
			{/if}

			{#if decides}
				<!-- Last in the document: the page's pinned foot, until its own column appears and it stands there. -->
				<div class="@[60rem]:col-start-2 @[60rem]:row-start-1">
					<StickyActionBar desktop="static" staticFrom="@60rem" reserve>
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
					</StickyActionBar>
				</div>
			{/if}
		</div>

		<Dialog.Root bind:open={returnOpen}>
			<Dialog.Content size="sm" pending={pending === "return"} dragToDismiss={false} returnFocus={heading}>
				<Dialog.Header>
					<Dialog.Title>Return this claim?</Dialog.Title>
					<Dialog.Description>{firstName} gets your note by email and can send the claim again.</Dialog.Description>
				</Dialog.Header>
				<Dialog.Body>
					<div class="flex flex-col gap-stack">
						{#if returnRefused && form}<Callout tone="critical" title="That did not go through" subtitle={form.message} />{/if}
						<form bind:this={sending} id="{uid}-return" method="POST" action={formActions.return} novalidate onsubmit={sendBack}>
							{@render about(claim.reference)}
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
	{/if}
</PageShell>

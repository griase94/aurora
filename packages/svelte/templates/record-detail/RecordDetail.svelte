<!--
	A record's own page: one claim with what it is, how it stands, the evidence,
	its history, and the decision a reviewer takes on it.

	The screen fetches nothing. `claim` is the record (`null` while it loads,
	or when there is none), `problem` a load that failed, `form` the answer of
	a refused decision. Approving and taking an approval back are plain posts
	to `formActions`, with or without JavaScript; returning asks for a reason
	in a dialog, which needs it.
-->
<script lang="ts" module>
	export type ClaimStatus = "new" | "checking" | "approved" | "returned" | "paid";

	export type ClaimEvent = {
		/** ISO instant. */
		at: string;
		kind: "submitted" | "returned" | "resubmitted" | "approved" | "paid";
		/** Who did it, as shown. */
		by: string;
		/** What they wrote with it. */
		note?: string;
	};

	export type ClaimRecord = {
		reference: string;
		status: ClaimStatus;
		what: string;
		/** Integer minor units (cents). */
		amountCents: number;
		/** ISO date the expense was paid, `YYYY-MM-DD`. */
		date: string;
		category?: string;
		/** What the claimant wrote with the claim. */
		note?: string;
		claimant: { name: string; email: string; iban: string };
		receipt: { name: string; bytes: number; href: string; previewUrl?: string } | null;
		/** ISO date the money goes out, or went out. */
		payoutOn?: string;
		/** Oldest first; the first entry is the claim arriving. */
		history: ClaimEvent[];
	};

	/**
	 * A decision the server refused. `stale` says the record changed since this
	 * page loaded it: the decision is no longer offered, and the notice offers
	 * to load the record again.
	 */
	export type DecisionRefusal = { ok: false; message: string; reason?: string; stale?: boolean };
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { Button } from "@aurora/svelte/button";
	import { Callout } from "@aurora/svelte/callout";
	import { CARD_SURFACE } from "@aurora/svelte/classes";
	import { useAurora } from "@aurora/svelte/context";
	import { formatInstant } from "@aurora/svelte/date";
	import * as Dialog from "@aurora/svelte/dialog";
	import { EmptyState } from "@aurora/svelte/empty-state";
	import { EntityRow } from "@aurora/svelte/entity-row";
	import { FactsTable, type FactRow } from "@aurora/svelte/facts-table";
	import * as Field from "@aurora/svelte/field";
	import { formatIban } from "@aurora/svelte/iban-field";
	import { IdChip } from "@aurora/svelte/id-chip";
	import { Money } from "@aurora/svelte/money-display";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { Skeleton } from "@aurora/svelte/skeleton";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { StickyActionBar } from "@aurora/svelte/sticky-action-bar";
	import { Textarea } from "@aurora/svelte/textarea";
	import { Timeline, TimelineItem } from "@aurora/svelte/timeline";
	import FileText from "@lucide/svelte/icons/file-text";
	import FileX from "@lucide/svelte/icons/file-x";
	import Lock from "@lucide/svelte/icons/lock";

	let {
		claim = null,
		loading = false,
		problem = null,
		form = null,
		pending = null,
		returning = false,
		listHref = "/claims",
		formActions = { approve: "?/approve", return: "?/return", reopen: "?/reopen" },
		onretry,
		onapprove,
		onreturn,
		onreopen,
	}: {
		/** The record; `null` while it loads, and when there is none. */
		claim?: ClaimRecord | null;
		loading?: boolean;
		/** The record could not be loaded. */
		problem?: { title: string; description: string } | null;
		/** A decision the server refused; `null` otherwise. */
		form?: DecisionRefusal | null;
		/** The decision on its way. */
		pending?: "approve" | "return" | "reopen" | null;
		/** The refusal in `form` is a return's: the page opens with the return dialog showing, and the refusal is said in it. */
		returning?: boolean;
		/** The list this record belongs to. */
		listHref?: string;
		/** Where each decision posts. */
		formActions?: { approve: string; return: string; reopen: string };
		/** Load the record again, after a failed load or a stale refusal. Without it the page fetches its own address afresh. */
		onretry?: () => void;
		onapprove?: (event: SubmitEvent) => void;
		onreturn?: (event: SubmitEvent) => void;
		onreopen?: (event: SubmitEvent) => void;
	} = $props();

	const uid = $props.id();
	const reasonId = `${uid}-reason`;
	const aurora = useAurora();

	const STATUS = {
		new: { label: "New", tone: "info" },
		checking: { label: "Checking", tone: "open" },
		approved: { label: "Approved", tone: "success" },
		returned: { label: "Returned", tone: "warn" },
		paid: { label: "Paid", tone: "neutral" },
	} as const;

	const EVENT = {
		submitted: "Claim sent",
		returned: "Returned",
		resubmitted: "Sent again",
		approved: "Approved",
		paid: "Paid",
	} as const;

	/** The record and, from 60rem of page width, a side column of 20rem. The action bar below names the same width. */
	const COLUMNS = "grid gap-x-12 gap-y-8 @[40rem]:gap-y-section @[60rem]:grid-cols-[minmax(0,1fr)_20rem] @[60rem]:gap-y-stack-loose";
	/** The record's sections, closer together on a phone. */
	const SECTIONS = "flex min-w-0 flex-col gap-8 @[40rem]:gap-section";

	// A day in the app's zone, from a date or from an instant: late in the evening an instant is already the next day further east.
	const day = (value: string) =>
		formatInstant(value, { locale: aurora.locale, timeZone: aurora.timeZone, hourCycle: aurora.hourCycle, dateStyle: "long", timeStyle: null });
	const moment = (value: string) =>
		formatInstant(value, { locale: aurora.locale, timeZone: aurora.timeZone, hourCycle: aurora.hourCycle, dateStyle: "medium", timeStyle: "short" });
	const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`);

	const sent = $derived(claim?.history[0]);
	const firstName = $derived(claim?.claimant.name.split(" ")[0] ?? "");
	// The last time the claim went back, and whether it has come again since.
	const round = $derived.by(() => {
		const history = claim?.history ?? [];
		const kinds = history.map((event) => event.kind);
		const back = kinds.lastIndexOf("returned");
		const came = kinds.lastIndexOf("resubmitted");
		return { returned: back < 0 ? undefined : history[back], resent: came > back ? history[came] : undefined };
	});

	const expense = $derived<FactRow[]>(
		claim
			? [
					{ label: "Expense date", value: day(claim.date), variant: "date" },
					...(claim.category ? [{ label: "Category", value: claim.category }] : []),
					...(claim.note ? [{ label: "Note", value: claim.note, block: true }] : []),
				]
			: [],
	);
	const payee = $derived<FactRow[]>(
		claim
			? [
					{ label: "Name", value: claim.claimant.name },
					{ label: "Email", value: claim.claimant.email, variant: "email" },
					{ label: "IBAN", value: formatIban(claim.claimant.iban), variant: "iban" },
				]
			: [],
	);

	// A stale refusal is about the record this page had when it arrived. Once another record object comes in, it is
	// answered, also where the app still holds `form` (SvelteKit resets it on a navigation, not when a load runs again).
	// It binds to the first record there is: a page that mounts while loading has none yet.
	let staleWith: { form: DecisionRefusal; claim: ClaimRecord } | undefined;
	const refusal = $derived.by(() => {
		if (!form?.stale || !claim) return form;
		if (staleWith?.form !== form) staleWith = { form, claim };
		return staleWith.claim === claim ? form : null;
	});
	// A refused return is said in the dialog while it is open: the page's own notice is behind it. A refusal
	// that brings the note back is a return's, whether or not the app also says so with `returning`.
	const returnRefused = $derived(refusal !== null && !refusal.stale && (returning || refusal.reason !== undefined));

	const waits = $derived(claim?.status === "new" || claim?.status === "checking");
	const decides = $derived(waits && !refusal?.stale);
	// Something is said above the sections: a refusal, what a settled claim means, or what a second round answered.
	const noticed = $derived((refusal !== null && !(returnRefused && returnOpen)) || !waits || round.resent !== undefined);

	let returnOpen = $state(untrack(() => !form?.stale && (returning || form?.reason !== undefined)));
	let reason = $state(untrack(() => form?.reason ?? ""));
	let reasonMissing = $state(false);

	// The dialog and its note belong to one claim while it waits for a decision. An answer that arrives on the
	// standing page, or a router that puts the next claim into it, leaves the dialog nothing to ask. A claim
	// that only changed underneath (a stale refusal) closes the dialog and keeps the note for the next try.
	let asking: string | undefined;
	$effect(() => {
		if (!claim) return;
		const other = asking !== undefined && asking !== claim.reference;
		asking = claim.reference;
		// A claim that arrived ends the reader's try: the next failure is a first one again.
		retried = false;
		if (!decides) returnOpen = false;
		if (waits && !other) return;
		returnOpen = false;
		reason = "";
		reasonMissing = false;
	});

	// Whether the reader sent something from this page since it last changed: only then is the change theirs.
	let acted = false;
	function send(handler?: (event: SubmitEvent) => void) {
		return (event: SubmitEvent) => {
			acted = true;
			handler?.(event);
		};
	}

	function sendBack(event: SubmitEvent) {
		// One decision at a time.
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
		acted = true;
		onreturn?.(event);
	}

	// A failure that follows the reader's own try is spoken. One that is there when the page arrives is not, and
	// neither is the one the reader has just pressed "Try again" on: that one is known, the next one is news.
	let retried = $state(false);
	let tried = $state.raw<object | null | undefined>(null);
	const speaks = $derived(retried && problem !== tried);
	$effect(() => {
		// A load in between takes the old failure off the screen: whatever stands there afterwards is news.
		if (loading) tried = null;
	});
	// Without a handler of the app's: the page's own address, fetched afresh, without the mark a form action
	// left in its query. Not a reload, which after a refused post would offer to send that post again.
	function again() {
		acted = true;
		retried = true;
		tried = problem;
		if (onretry) {
			onretry();
			return;
		}
		const kept = [...new URLSearchParams(location.search)].filter(([key]) => !key.startsWith("/"));
		const query = new URLSearchParams(kept).toString();
		location.assign(location.origin + location.pathname + (query ? `?${query}` : ""));
	}

	const back = $derived({ href: listHref, label: "Claims" });
	let head = $state<HTMLElement | null>(null);
	// The page's heading, ready to take the focus when a decision changes the page in place.
	function heading() {
		const title = head?.querySelector<HTMLElement>("h1") ?? null;
		if (title) title.tabIndex = -1;
		return title;
	}
	let notice = $state<HTMLElement>();
	// What the page showed before it last changed in place. A load in between does not count as a first arrival.
	let shown: { reference: string; status: ClaimStatus; refusal: DecisionRefusal | null; asked: boolean } | undefined;
	$effect(() => {
		if (loading || !claim) return;
		const was = shown;
		shown = { reference: claim.reference, status: claim.status, refusal, asked: returnOpen };
		// The reader's own act changed the page and its button went with the old state: the head, where the new state
		// stands, takes the focus. A change nobody here caused leaves the focus, and the scroll, where the reader has them.
		const settle = () => {
			if (acted && (!document.activeElement || document.activeElement === document.body)) heading()?.focus();
			acted = false;
		};
		// A dialog that was open hands its focus back itself. Where it could not, because it went with the page
		// during a load, nothing holds the focus and the head takes it.
		if (was?.asked) {
			if (!shown.asked) settle();
			return;
		}
		// The first claim on the page, or another one: the reader's own only after "Try again".
		if (!was || was.reference !== shown.reference) {
			settle();
			return;
		}
		const refused = shown.refusal !== null && shown.refusal !== was.refusal;
		if (was.status !== shown.status || (refused && shown.refusal?.stale) || (was.refusal?.stale && !shown.refusal)) {
			// Decided, refused as stale, or loaded again after that.
			settle();
		} else if (refused) {
			// A refusal that leaves the buttons in place only has to be seen.
			notice?.scrollIntoView({ block: "nearest" });
			acted = false;
		}
	});
</script>

{#snippet loadAgain()}
	<Button size="sm" variant="secondary" onclick={again}>Load it again</Button>
{/snippet}

<!-- What the reviewer wrote when the claim went back, and what the claimant wrote when it came again. -->
{#snippet exchange()}
	{#if round.returned?.note}<p class="mt-1 text-pretty wrap-anywhere">{round.returned.by.split(" ")[0]} asked: “{round.returned.note}”</p>{/if}
	{#if round.resent?.note}<p class="mt-1 text-pretty wrap-anywhere">{firstName} answered: “{round.resent.note}”</p>{/if}
{/snippet}

<PageShell>
	{#if loading}
		<!-- The outline stands where the claim will: head, record, history. Whether there is a decision is not known yet. -->
		<h1 class="sr-only">Claim</h1>
		<PageHeader {back}>
			{#snippet trailing()}<Skeleton shape="block" class="h-7.5 w-64" label="Loading the claim" />{/snippet}
			{#snippet meta()}<Skeleton lineRole="meta" class="w-48" label={null} />{/snippet}
		</PageHeader>
		<div class={COLUMNS}>
			<div class={SECTIONS}>
				{#each [3, 1, 3] as lines, i (i)}
					<div class="flex flex-col gap-stack">
						<Skeleton class="w-24" label={null} />
						<div class="{CARD_SURFACE} p-(--card-pad)"><Skeleton {lines} label={null} /></div>
					</div>
				{/each}
			</div>
			<div class="flex flex-col gap-stack">
				<Skeleton class="w-24" label={null} />
				<Skeleton lines={2} label={null} />
			</div>
		</div>
	{:else if problem}
		<PageHeader {back} />
		<!-- Words only, as for a claim that is not there: the drawing belongs to a first use, and both are dead ends. -->
		<EmptyState character="words" headingLevel={1} live={speaks} title={problem.title} description={problem.description}>
			{#snippet action()}<Button onclick={again}>Try again</Button>{/snippet}
		</EmptyState>
	{:else if !claim}
		<!-- No way back in a head of its own: the one button leads there. -->
		<EmptyState character="words" headingLevel={1} title="There is no claim here" description="It may have been withdrawn, or the link is incomplete.">
			{#snippet action()}<Button variant="secondary" href={listHref}>Back to all claims</Button>{/snippet}
		</EmptyState>
	{:else}
		{@const status = STATUS[claim.status]}
		<!-- What it is and how much on the title line, as in the list the reader came from. How it stands opens the line of
		     facts, not `trailing`: there it would come between a long title and its amount. -->
		<PageHeader bind:ref={head} title={claim.what} {back}>
			{#snippet figure()}<Money valueInCents={claim.amountCents} class="font-semibold" />{/snippet}
			{#snippet meta()}
				<span class="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1">
					<StatusPill size="md" tone={status.tone}>{status.label}</StatusPill>
					{#if !claim.receipt}
						<!-- The flag the list shows beside the status: what should weigh on the decision stands where the decision is read. -->
						<StatusPill size="md" tone="warn">{#snippet icon()}<FileX />{/snippet}No receipt</StatusPill>
					{/if}
					<IdChip value={claim.reference} />
					{#if sent}<span>{claim.claimant.name} · sent {day(sent.at)}</span>{/if}
				</span>
			{/snippet}
		</PageHeader>
		<!-- From 60rem of page width the history stands beside the record with the decision above it, one column of their own; below that everything is one column and the decision is the page's pinned foot. -->
		<div class="{COLUMNS} {decides ? '@[60rem]:grid-rows-[auto_1fr]' : ''}">
			<div class="{SECTIONS} {decides ? '@[60rem]:row-span-2' : ''}">
				{#if noticed}
					<div class="flex flex-col gap-stack">
						{#if refusal && !(returnRefused && returnOpen)}
							<div bind:this={notice} class="scroll-mt-24">
								{#if refusal.stale}
									<Callout tone="critical" title="This claim has changed" subtitle={refusal.message} actions={loadAgain} />
								{:else}
									<Callout tone="critical" title="That did not go through" subtitle={refusal.message} />
								{/if}
							</div>
						{/if}
						{#if claim.status === "returned"}
							<Callout
								tone="warn"
								role="status"
								title="Waiting for {firstName}"
								subtitle={round.returned ? `Returned on ${day(round.returned.at)}. The claim comes back here when ${firstName} sends it again.` : undefined}
								children={round.returned?.note ? exchange : undefined}
							/>
						{:else if claim.status === "approved"}
							<!-- The pill already says Approved: the notice says what comes next, and until when the approval can be taken back. -->
							<Callout
								tone="success"
								title={claim.payoutOn ? `To be paid on ${day(claim.payoutOn)}` : "Waiting to be paid"}
								subtitle={claim.payoutOn ? "You can take the approval back until then." : "You can take the approval back until the money goes out."}
							>
								{#snippet actions()}
									<form method="POST" action={formActions.reopen} onsubmit={send(onreopen)}>
										<Button type="submit" size="sm" variant="secondary" pending={pending === "reopen"}>Take back approval</Button>
									</form>
								{/snippet}
							</Callout>
						{:else if claim.status === "paid"}
							<Callout tone="neutral" title={claim.payoutOn ? `Paid on ${day(claim.payoutOn)}` : "Paid"} subtitle="A paid claim can no longer be changed.">
								{#snippet icon()}<Lock />{/snippet}
							</Callout>
						{:else if round.resent}
							<!-- A claim that went back and came again: what was asked and what was answered stand under the head, before the decision is taken a second time. -->
							<Callout tone="info" role="note" title="Sent again on {day(round.resent.at)}" children={round.returned?.note || round.resent.note ? exchange : undefined} />
						{/if}
					</div>
				{/if}

				<section class="flex flex-col gap-stack" aria-labelledby="{uid}-expense">
					<h2 id="{uid}-expense" class="text-title-s font-semibold text-ink-900">The expense</h2>
					<div class="{CARD_SURFACE} px-(--card-pad) py-2"><FactsTable rows={expense} /></div>
				</section>

				<section class="flex flex-col gap-stack" aria-labelledby="{uid}-receipt">
					<h2 id="{uid}-receipt" class="text-title-s font-semibold text-ink-900">Receipt</h2>
					{#if claim.receipt}
						{@const receipt = claim.receipt}
						<EntityRow title={receipt.name} truncate href={receipt.href} ariaLabel="Open {receipt.name}">
							{#snippet leading()}
								{#if receipt.previewUrl}
									<img src={receipt.previewUrl} alt="" class="size-9 rounded-inner object-cover" />
								{:else}
									<FileText class="size-5 text-ink-500" aria-hidden="true" />
								{/if}
							{/snippet}
							{#snippet meta()}<span>{size(receipt.bytes)}</span>{/snippet}
						</EntityRow>
					{:else}
						<p class="text-body text-ink-700">No receipt came with this claim.</p>
					{/if}
				</section>

				<section class="flex flex-col gap-stack" aria-labelledby="{uid}-payee">
					<h2 id="{uid}-payee" class="text-title-s font-semibold text-ink-900">Pay to</h2>
					<div class="{CARD_SURFACE} px-(--card-pad) py-2"><FactsTable rows={payee} labelWidth="4.5rem" /></div>
				</section>
			</div>

			<aside class="flex flex-col gap-stack @[60rem]:col-start-2 {decides ? '@[60rem]:row-start-2' : ''}" aria-labelledby="{uid}-history">
				<h2 id="{uid}-history" class="text-title-s font-semibold text-ink-900">History</h2>
				<Timeline>
					{#each claim.history as event (event.at + event.kind)}
						<TimelineItem size="sm" tone={event.kind === "returned" ? "warn" : "success"}>
							<p class="text-body font-medium text-ink-900">{EVENT[event.kind]}</p>
							<p class="text-meta text-ink-500">{moment(event.at)} · {event.by}</p>
							{#if event.note}
								<p class="mt-1 text-body text-pretty wrap-anywhere text-ink-700">{event.note}</p>
							{/if}
						</TimelineItem>
					{/each}
				</Timeline>
			</aside>

			{#if decides}
				<!-- Last in the document: the page's pinned foot, until its own column appears and it stands there. -->
				<div class="@[60rem]:col-start-2 @[60rem]:row-start-1">
					<StickyActionBar desktop="static" staticFrom="@60rem" reserve>
						<!-- Two equal halves on a phone and beside the record; at their own width in between. -->
						<div class="grid grid-cols-2 gap-3 md:flex md:justify-end @[60rem]:grid">
							<Button variant="secondary" disabled={pending !== null} onclick={() => (returnOpen = true)}>Return claim</Button>
							<form method="POST" action={formActions.approve} onsubmit={send(onapprove)} class="grid">
								<Button type="submit" pending={pending === "approve"}>Approve</Button>
							</form>
						</div>
					</StickyActionBar>
				</div>
			{/if}
		</div>

		<!-- aurora-check-ignore dialog-unsaved: the note lives in the page and is there again on the next opening -->
		<Dialog.Root bind:open={returnOpen}>
			<!-- The reason is typed: a drag on a phone must not close the sheet and lose it. -->
			<Dialog.Content size="sm" pending={pending === "return"} dragToDismiss={false} returnFocus={heading}>
				<Dialog.Header>
					<Dialog.Title>Return this claim?</Dialog.Title>
					<Dialog.Description>{firstName} gets your note by email and can send the claim again.</Dialog.Description>
				</Dialog.Header>
				<Dialog.Body>
					<div class="flex flex-col gap-stack">
						{#if returnRefused && refusal}
							<Callout tone="critical" title="That did not go through" subtitle={refusal.message} />
						{/if}
						<form id="{uid}-return" method="POST" action={formActions.return} novalidate onsubmit={sendBack}>
							<Field.Root for={reasonId} name="reason" required error={reasonMissing && !reason.trim() ? "Say what needs to change." : undefined}>
								<Field.Label>What needs to change?</Field.Label>
								<Textarea bind:value={reason} rows={3} />
							</Field.Root>
						</form>
					</div>
				</Dialog.Body>
				<Dialog.Footer>
					<Dialog.Close data-dialog-cancel>
						{#snippet child({ props })}<Button {...props} variant="ghost">Cancel</Button>{/snippet}
					</Dialog.Close>
					<Button type="submit" form="{uid}-return" pending={pending === "return"}>Return claim</Button>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	{/if}
</PageShell>

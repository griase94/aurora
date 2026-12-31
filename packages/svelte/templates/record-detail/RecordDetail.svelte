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

	/**
	 * A picture of the receipt, whatever kind of file it is: for a PDF, its first page. Width and height are the
	 * picture's own, in pixels, so the page keeps its room while it loads. `alt` says what can be read on it.
	 */
	export type ReceiptPreview = { url: string; width: number; height: number; alt: string };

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
		receipt: { name: string; bytes: number; href: string; preview?: ReceiptPreview } | null;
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
	import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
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

	/**
	 * The record and, from 60rem of page width, a side column of 20rem. The action bar below names the same width. Cards of
	 * one record stand as far apart down the page as across it, closer than the regions of a page (`gap-section`).
	 */
	const COLUMNS = "grid gap-8 @[60rem]:grid-cols-[minmax(0,1fr)_20rem]";
	const SECTIONS = "@container/record min-w-0";
	/**
	 * The facts with the receipt they are checked against: under each other, and side by side once the record's own
	 * column has 42rem, so the amount, the date and the receipt are in one look.
	 */
	const EVIDENCE = "grid gap-8 @[42rem]/record:grid-cols-2 @[42rem]/record:grid-rows-[auto_1fr]";
	const SECTION = "flex min-w-0 flex-col gap-stack";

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
	/** A value longer than fits beside its label in a narrow card stands under it, where it would break into pieces. */
	const under = (value: string, fits: number) => (value.length > fits ? "auto" : false);
	const payee = $derived<FactRow[]>(
		claim
			? [
					{ label: "Name", value: claim.claimant.name, block: under(claim.claimant.name, 24) },
					{ label: "Email", value: claim.claimant.email, variant: "email", block: under(claim.claimant.email, 28) },
					{ label: "IBAN", value: formatIban(claim.claimant.iban), variant: "iban" },
				]
			: [],
	);

	// A refusal is about the record this page had when it arrived, and it is answered for good, also where the app still
	// holds `form` (SvelteKit resets it on a navigation, not when a load runs again): a stale one once another record
	// object comes in, any other once the claim has another status or is another claim.
	// It binds to the first record there is: a page that mounts while loading has none yet.
	let refusedOn: { form: DecisionRefusal; claim: ClaimRecord; answered: boolean } | undefined;
	const refusal = $derived.by(() => {
		if (!form || !claim) return form;
		if (refusedOn?.form !== form) refusedOn = { form, claim, answered: false };
		const then = refusedOn.claim;
		if (form.stale ? then !== claim : then.reference !== claim.reference || then.status !== claim.status) refusedOn.answered = true;
		return refusedOn.answered ? null : form;
	});
	// A refused return is said in the dialog while it is open: the page's own notice is behind it. A refusal
	// that brings the note back is a return's, whether or not the app also says so with `returning`.
	const returnRefused = $derived(refusal !== null && !refusal.stale && (returning || refusal.reason !== undefined));

	const waits = $derived(claim?.status === "new" || claim?.status === "checking");
	const decides = $derived(waits && !refusal?.stale);

	let returnOpen = $state(untrack(() => !form?.stale && (returning || form?.reason !== undefined)));
	let reason = $state(untrack(() => form?.reason ?? ""));
	let reasonMissing = $state(false);
	// Something is said above the sections: a refusal, what a settled claim means, or what a second round answered.
	const noticed = $derived((refusal !== null && !(returnRefused && returnOpen)) || !waits || round.resent !== undefined);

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
		// The dialog is still on its way out: an empty note is no gap in it any more.
		reasonMissing = false;
		noteSent = false;
	});

	/** Asking for a receipt is a return with its note already written; the reviewer can still change it. */
	const ASK_FOR_RECEIPT = "Please add the receipt. If there is none, tell us why.";
	/** The note was sent once: whatever came of it, it is the reviewer's own now. */
	let noteSent = untrack(() => form?.reason !== undefined);
	function openReturn(note = "") {
		// Each opening starts without the complaint about the last one, and a return for another reason without a
		// request for the receipt that was only looked at.
		reasonMissing = false;
		if (reason === ASK_FOR_RECEIPT && !noteSent) reason = "";
		if (!reason.trim()) reason = note;
		returnOpen = true;
	}

	// Whether the reader sent something from this page since it last changed: only then is the change theirs.
	let acted = false;
	function send(handler: ((event: SubmitEvent) => void) | undefined) {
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
		noteSent = true;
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

<!-- As high as the title that comes, so nothing under it moves. -->
{#snippet titleRoom()}<div class="flex h-[1lh] items-center text-title-s"><Skeleton class="w-24" label={null} /></div>{/snippet}

{#snippet outline(rows: number)}
	<div class="{CARD_SURFACE} px-(--card-pad) py-2">
		{#each { length: rows } as _, i (i)}<div class="py-2.5"><Skeleton label={null} /></div>{/each}
	</div>
{/snippet}

{#snippet loadAgain()}
	<Button size="sm" variant="secondary" onclick={again}>Load it again</Button>
{/snippet}

<!-- What the claimant wrote when the claim came again. What was asked stands in the history, once. -->
{#snippet answer()}
	<p class="mt-1 text-pretty wrap-anywhere">{firstName} answered: “{round.resent?.note}”</p>
{/snippet}

<PageShell>
	{#if loading}
		<!-- The outline stands where the claim will. Most claims that are opened wait for a decision, so its place is held beside the record; the pinned foot comes with the claim. -->
		<h1 class="sr-only">Claim</h1>
		<PageHeader {back}>
			{#snippet trailing()}<Skeleton shape="block" class="h-15 w-48 md:h-7.5 md:w-64" label="Loading the claim" />{/snippet}
			{#snippet figure()}<Skeleton shape="block" class="h-7.5 w-20" label={null} />{/snippet}
			{#snippet meta()}<span class="flex flex-col gap-1.5"><span class="flex h-8 items-center pt-1"><Skeleton lineRole="meta" class="w-48" label={null} /></span><Skeleton lineRole="meta" class="w-56 md:hidden" label={null} /></span>{/snippet}
		</PageHeader>
		<div class={COLUMNS}>
			<div class={SECTIONS}>
				<div class={EVIDENCE}>
					<div class={SECTION}>
						{@render titleRoom()}
						{@render outline(4)}
					</div>
					<div class="{SECTION} @[42rem]/record:row-span-2">
						{@render titleRoom()}
						<!-- A picture in the shape of a photo of a receipt, no taller than the real one may be, and the file's line. -->
						<div class="{CARD_SURFACE} flex flex-col">
							<div class="p-(--card-pad)"><Skeleton shape="block" class="aspect-square max-h-88 w-full" label={null} /></div>
							<div class="px-(--card-pad) py-3"><Skeleton label={null} /></div>
						</div>
					</div>
					<div class={SECTION}>
						{@render titleRoom()}
						{@render outline(3)}
					</div>
				</div>
			</div>
			<div class="flex flex-col gap-8">
				<div class="{SECTION} hidden @[60rem]:flex">
					{@render titleRoom()}
					<div class="grid grid-cols-2 gap-3"><Skeleton shape="block" class="h-11" label={null} /><Skeleton shape="block" class="h-11" label={null} /></div>
				</div>
				<div class={SECTION}>
					{@render titleRoom()}
					<div class="{CARD_SURFACE} px-(--card-pad) py-4.5"><Skeleton lines={2} label={null} /></div>
				</div>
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
					<!-- A claim that changed meanwhile: how it stands now is not known here, and the old word would contradict the notice. -->
					{#if !refusal?.stale}<StatusPill size="md" tone={status.tone}>{status.label}</StatusPill>{/if}
					{#if !claim.receipt}
						<!-- The flag the list shows beside the status: what should weigh on the decision stands where the decision is read. -->
						<StatusPill size="md" tone="warn">{#snippet icon()}<FileX />{/snippet}No receipt</StatusPill>
					{/if}
					<IdChip value={claim.reference} />
					{#if sent}<span>{claim.claimant.name} · sent {day(sent.at)}</span>{/if}
				</span>
			{/snippet}
		</PageHeader>
		{#if noticed}
			<!-- Over all columns, so their titles stay on one line. -->
			<div class="mb-8 flex flex-col gap-stack">
				{#if refusal && !(returnRefused && returnOpen)}
					<div bind:this={notice} class="scroll-mt-24">
						{#if refusal.stale}
							<Callout tone="critical" title="This claim has changed" subtitle={refusal.message} actions={loadAgain} />
						{:else}
							<Callout tone="critical" title="That did not go through" subtitle={refusal.message} />
						{/if}
					</div>
				{/if}
				{#if refusal?.stale}
					<!-- How the claim stands now is not known here, so nothing is said about it and nothing offered. -->
				{:else if claim.status === "returned"}
					<Callout
						tone="warn"
						role="status"
						title="Waiting for {firstName}"
						subtitle={round.returned ? `Returned on ${day(round.returned.at)}. The claim comes back here when ${firstName} sends it again.` : undefined}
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
					<!-- A claim that went back and came again: the answer stands under the head, before the decision is taken a second time. -->
					<Callout tone="info" role="note" title="Sent again on {day(round.resent.at)}" children={round.resent.note ? answer : undefined} />
				{/if}
			</div>
		{/if}

		<!-- From 60rem of page width the history stands beside the record with the decision above it, one column of their own; below that everything is one column and the decision is the page's pinned foot. -->
		<div class="{COLUMNS} {decides ? '@[60rem]:grid-rows-[auto_1fr]' : ''}">
			<div class="{SECTIONS} {decides ? '@[60rem]:row-span-2' : ''}">
				<div class={EVIDENCE}>
					<section class={SECTION} aria-labelledby="{uid}-expense">
						<h2 id="{uid}-expense" class="text-title-s font-semibold text-ink-900">The expense</h2>
						<div class="{CARD_SURFACE} px-(--card-pad) py-2"><FactsTable rows={expense} labelWidth="7rem" /></div>
					</section>

					<section class="{SECTION} @[42rem]/record:row-span-2" aria-labelledby="{uid}-receipt">
						<h2 id="{uid}-receipt" class="text-title-s font-semibold text-ink-900">Receipt</h2>
						{#if claim.receipt}
							{@const { preview, name, bytes, href } = claim.receipt}
							<!-- One link: the picture, whole and never cut, with the file it opens under it. A total outside the frame is what
							     a claim is sent back for. It is never taller than 22rem, so a wide column or a long till roll leaves the next
							     facts in reach; the file shows it large. Without a picture the file's line stands alone. -->
							<a {href} class="{CARD_SURFACE} flex flex-col overflow-clip focus-visible:focus-ring">
								{#if preview}
									<span class="bg-muted p-(--card-pad)">
										<!-- The width that makes it 22rem tall, never more than its own or the column's: set, not left to the file, so its place is held before it arrives. -->
										<img src={preview.url} alt={preview.alt} width={preview.width} height={preview.height} style:width="min(100%, {preview.width}px, {(22 * preview.width) / preview.height}rem)" class="mx-auto h-auto rounded-control" />
									</span>
								{/if}
								<span class="flex items-center gap-3 px-(--card-pad) py-3">
									{#if !preview}<FileText class="size-5 shrink-0 text-ink-500" aria-hidden="true" />{/if}
									<span class="min-w-0 flex-1 text-body font-medium wrap-anywhere text-ink-900"><span class="sr-only">Open </span>{name}</span>
									<span class="shrink-0 text-meta text-ink-500 tabular-nums">{size(bytes)}</span>
									<ArrowUpRight class="icon-sm shrink-0 text-ink-500" aria-hidden="true" />
								</span>
							</a>
						{:else}
							{#snippet request()}<Button size="sm" variant="secondary" disabled={pending !== null} onclick={() => openReturn(ASK_FOR_RECEIPT)}>Ask for the receipt</Button>{/snippet}
							<Callout tone="warn" role="note" title="No receipt came with this claim" actions={decides ? request : undefined} />
						{/if}
					</section>

					<section class={SECTION} aria-labelledby="{uid}-payee">
						<h2 id="{uid}-payee" class="text-title-s font-semibold text-ink-900">Pay to</h2>
						<div class="{CARD_SURFACE} px-(--card-pad) py-2"><FactsTable rows={payee} labelWidth="4.5rem" /></div>
					</section>
				</div>
			</div>

			<aside class="flex flex-col gap-stack @[60rem]:col-start-2 {decides ? '@[60rem]:row-start-2' : ''}" aria-labelledby="{uid}-history">
				<h2 id="{uid}-history" class="text-title-s font-semibold text-ink-900">History</h2>
				<!-- As high above its first line as the facts beside it. -->
				<div class="{CARD_SURFACE} px-(--card-pad) py-4.5">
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
				</div>
			</aside>

			{#if decides}
				<!-- Last in the document: the page's pinned foot, until its own column appears and it stands there. -->
				<section class="{SECTION} @[60rem]:col-start-2 @[60rem]:row-start-1" aria-labelledby="{uid}-decision">
					<!-- Its heading stands on one line with the others, so its buttons start where the cards do. In the pinned foot there is no line to keep. -->
					<h2 id="{uid}-decision" class="hidden text-title-s font-semibold text-ink-900 @[60rem]:block">Your decision</h2>
					<StickyActionBar desktop="static" staticFrom="@60rem" reserve>
						<!-- Two equal halves on a phone and beside the record; as wide as their words in between. -->
						<div class="grid grid-cols-2 gap-3 @[34rem]:flex @[34rem]:justify-end @[60rem]:grid">
							<Button variant="secondary" disabled={pending !== null} onclick={() => openReturn()}>Return claim</Button>
							<form method="POST" action={formActions.approve} onsubmit={send(onapprove)} class="grid">
								<Button type="submit" pending={pending === "approve"}>Approve</Button>
							</form>
						</div>
					</StickyActionBar>
				</section>
			{/if}
		</div>

		<Dialog.Root bind:open={returnOpen}>
			<!-- The reason is typed: a drag on a phone must not close the sheet and lose it. -->
			<!-- aurora-check-ignore dialog-unsaved: a note given up is there again the next time this opens -->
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

<!--
	Deciding on one record after the other: the claim in front with its evidence,
	what it is and who gets the money, and the decision. A decision brings the
	next claim into the same place; what was decided last stays in one line over
	its name, with the way to take it back.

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
		href: string;
	};

	/** What this round came to; shown at its end. */
	export type Tally = { approved: number; approvedCents: number; returned: number; later: number };

	export type Decision = "approve" | "return" | "later" | "undo";

	/**
	 * A decision the server refused, and the claim it was about. That need not be the one in front any more: the answer
	 * may already carry the next one, and a decision can be taken back in vain. `reason`: the note of a refused return,
	 * so nobody types it again. `stale`: somebody else decided the claim meanwhile, so nothing but going on is left for it.
	 */
	export type QueueRefusal = {
		ok: false;
		decision: Decision;
		reference: string;
		what: string;
		href: string;
		/** Why, in a sentence. */
		message: string;
		reason?: string;
		stale?: boolean;
	};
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
		/** How many the queue held when this round began: it stays that number until the round ends. */
		total: number;
		/** The claims after it, in their order; the first few are enough. Shown on a very wide page. */
		next?: { reference: string; what: string; amountCents: number; person: string }[];
		/** The decision before this one; `null` at the start of a round. */
		last?: LastDecision | null;
		/** What the round came to. */
		tally: Tally;
		loading?: boolean;
		/** The queue could not be loaded. */
		problem?: { title: string; description: string } | null;
		/** A decision the server refused; `null` otherwise. */
		form?: QueueRefusal | null;
		/** The decision on its way: set it in `ondecide`, and keep it until the answer stands on the page. No other decision starts before. */
		pending?: Decision | null;
		/** The page opens with the dialog that asks for a note, for a link that leads there. A refused return opens it as well, with its `reason`. */
		returning?: boolean;
		/** The list the queue was made from. */
		listHref?: string;
		/** A new round of what was left for later; needed when `tally.later` can be more than 0. */
		laterHref?: string;
		/** Where each decision posts, with the `reference` it is about, so a page left open never decides on another claim. */
		formActions?: Record<Decision, string>;
		/** Load the queue again after it failed. Without it the page is loaded again. */
		onretry?: () => void;
		/** A decision is about to be posted; `event.preventDefault()` takes it over. */
		ondecide?: (kind: Decision, event: SubmitEvent) => void;
	} = $props();

	const uid = $props.id();
	const reasonId = `${uid}-reason`;
	const aurora = useAurora();

	/**
	 * From 60rem of page width the evidence, and beside it a column with the decision over the facts: it stands in the same
	 * place for every claim. The action bar names that width as well. From 96rem what comes next has a column of its own,
	 * beside the claim with its name and its amount.
	 */
	const PAGE = "@[96rem]:grid @[96rem]:grid-cols-[minmax(0,1fr)_24rem] @[96rem]:grid-rows-[auto_1fr] @[96rem]:gap-x-8";
	const CLAIM =
		"grid gap-8 @[60rem]:grid-cols-[minmax(0,1fr)_22rem] @[60rem]:grid-rows-[auto_1fr] @[96rem]:grid-cols-[minmax(0,1fr)_24rem]";
	const DECISION = "@[60rem]:col-start-2 @[60rem]:row-start-1";
	const FACTS = "@[60rem]:col-start-2 @[60rem]:row-start-2";
	/** The head over the claim, and the claim: with what comes next beside it, two rows that column shares, so its heading stands on the line of the others. */
	const FRONT = "min-w-0 @[96rem]:row-span-2 @[96rem]:grid @[96rem]:grid-cols-[minmax(0,1fr)] @[96rem]:grid-rows-subgrid";
	const NEXT = "hidden @[96rem]:col-start-2 @[96rem]:row-start-2 @[96rem]:flex";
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
	const REFUSED: Record<Decision, string> = { approve: "Not approved", return: "Not returned", later: "Not left for later", undo: "Not taken back" };
	/** The note that asks for a missing receipt; the reader can change it before it goes. */
	const ASK_FOR_RECEIPT = "Please add the receipt. A photo of it is enough.";

	/** The refusal the reader has gone on from: over, although the app may still hold it. */
	let past = $state.raw<QueueRefusal | null>(null);
	/** The refusal of the claim in front, and one that is about another claim: that one says so and leaves this one alone. */
	const refusal = $derived(form && form.reference === claim?.reference && (form.stale || form !== past) ? form : null);
	const elsewhere = $derived(form && !refusal && form !== past ? form : null);
	/** Taking back did not work, and still can: its button then stands with the refusal. */
	const undoable = $derived(elsewhere?.decision === "undo" && !elsewhere.stale && last?.reference === elsewhere.reference && last.kind !== "returned");
	const decides = $derived(claim !== null && !refusal?.stale);

	let returnOpen = $state(false);
	/** Whom the open dialog writes to: it keeps its claim while it closes, whatever stands behind it by then. */
	let asked = $state.raw<QueueClaim | null>(null);
	let reason = $state("");
	let reasonMissing = $state(false);
	/** The note was sent once: whatever came of it, it is the reader's own now. */
	let noteSent = false;

	/** What the reader did, and to which claim, until the answer has come: only then is a change on the page theirs. */
	let act: { kind: Decision | "again"; reference?: string } | null = null;
	/** The claim the last decision was about, also once the next one stands: a refusal can come later than that. */
	let decided: string | undefined;
	/**
	 * No press counts before this moment. After an answer, because a hasty second press was meant for the claim before;
	 * after a post without `pending`, because it was meant for the first press.
	 */
	let quietUntil = 0;
	const quiet = (ms: number) => (quietUntil = performance.now() + ms);
	const AFTER_AN_ANSWER_MS = 500;
	const AFTER_A_POST_MS = 2_000;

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
	/** What is said on landing once the closing dialog has let go of the focus; `null` while nobody has to land. */
	let landing: string | null = null;
	let returnButton = $state<HTMLElement | null>(null);

	/** A refusal in one breath, for the moments when its notice comes behind an open dialog, which hides the page from a screen reader. */
	const aloud = ({ decision, what, message }: QueueRefusal) => `${REFUSED[decision]}: ${what}. ${message}`;

	/** What stands on the page: a claim by its reference, a failure by its object, `null` at the end. */
	let shown: string | object | null | undefined;
	/** A claim has stood here: only the first one opens with the dialog, however many tries its load took. */
	let met = false;
	/** The refusal the page has dealt with. */
	let heard: QueueRefusal | null = null;
	$effect(() => {
		if (loading) return;
		const here = problem ?? claim?.reference ?? null;
		const was = shown;
		shown = here;
		const news = form !== heard && form !== past ? form : null;
		heard = form;
		const inDialog = untrack(() => returnOpen);
		// Somebody else was faster: the dialog has nothing left to ask.
		if (!decides) returnOpen = false;
		const first = !met && !problem && claim !== null;
		if (first) met = true;
		if (first && decides && (returning || refusal?.decision === "return")) {
			act = null;
			ask(refusal?.reason ?? "");
			noteSent = refusal?.reason !== undefined;
			return;
		}
		if (was === undefined) return;
		if (was === here) {
			if (!news || news.reference !== decided) return;
			const kind = act?.kind;
			act = null;
			quiet(AFTER_AN_ANSWER_MS);
			// The claim stays, and so does the place on the page: the refusal has to come into sight. Where the pressed button
			// went with it, the focus goes to the one that tries again, or to the heading, but never away from an open dialog.
			if (inDialog) {
				if (refusal?.stale) landing = aloud(refusal);
				// The refused return itself stands in the dialog.
				else if (refusal?.decision !== "return") announce(aloud(news));
			} else if (refusal?.stale || kind === "undo") ((undoable && refusalBox?.querySelector("button")) || heading())?.focus({ preventScroll: true });
			refusalBox?.scrollIntoView({ block: "nearest" });
			return;
		}
		// Taken back at the second try: the refusal of the first one is over, although the app may still hold it.
		if (act?.kind === "undo" && !news) past = form;
		// A note belongs to one claim: the next one starts without it, and without the dialog. A load that failed in
		// between is no next one: the claim may come back, and its note with it.
		returnOpen = false;
		if (!problem && claim?.reference !== untrack(() => asked?.reference)) {
			reason = "";
			noteSent = false;
		}
		// The dialog is still on its way out: an empty note is no gap in it any more.
		reasonMissing = false;
		quiet(AFTER_AN_ANSWER_MS);
		const words = [
			news && inDialog ? aloud(news) : "",
			// The new name is read with the focus; that the decision went through stands in the line over it.
			last && last.reference === was ? `${SAID[last.kind]}: ${last.what}.` : "",
			here === null && result ? `${result}.` : "",
			problem ? problem.description : "",
		]
			.filter(Boolean)
			.join(" ");
		if (inDialog) landing = act ? words : "";
		else if (act) land(words);
		act = null;
	});

	/** The refusal the open dialog has said: on the page it then only stands to be read again. */
	let said = $state.raw<QueueRefusal | null>(null);
	$effect(() => {
		if (returnOpen && refusal?.decision === "return") said = refusal;
	});

	/** Posts one decision, or stops it: one at a time, and none on a claim nobody can have read yet. */
	const send = (kind: Decision, reference: string | undefined) => (event: SubmitEvent) => {
		if (pending !== null || performance.now() < quietUntil) {
			event.preventDefault();
			return;
		}
		act = { kind, reference };
		decided = reference;
		// The button that takes back once more stands in the refusal, which stays until the answer: a form that leaves the
		// page while it is sent is not sent.
		if (kind !== "undo" || !undoable) past = form;
		ondecide?.(kind, event);
		if (pending === null) quiet(AFTER_A_POST_MS);
	};

	// A return for another reason starts without a request for the receipt that was only looked at.
	function ask(note = reason === ASK_FOR_RECEIPT && !noteSent ? "" : reason) {
		asked = claim;
		reason = note;
		reasonMissing = false;
		landing = null;
		returnOpen = true;
	}
	function sendBack(event: SubmitEvent) {
		if (pending === null && !reason.trim()) {
			event.preventDefault();
			reasonMissing = true;
			document.getElementById(reasonId)?.focus();
			return;
		}
		noteSent = true;
		send("return", asked?.reference)(event);
	}

	let approval = $state<HTMLFormElement>();
	let sending = $state<HTMLFormElement>();
	/** Command or Ctrl with Enter, and nothing else held: once per press, not while the key repeats. */
	const goes = (event: KeyboardEvent) =>
		event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && !event.repeat && !event.defaultPrevented;
	/** The shortcut of Approve: on that button and wherever nothing else answers to Enter. A link opens and any other button is pressed as ever. */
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
		act = { kind: "again" };
		// Whatever the next load brings is an answer to this press, the same failure once more included.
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
<svelte:window {onkeydown} onpageshow={() => (quietUntil = 0)} />

<!-- The claim a post is about: a page left open must not decide on whatever stands in front by then. -->
{#snippet about(reference: string)}<input type="hidden" name="reference" value={reference} />{/snippet}

{#snippet takeBack(from: LastDecision, variant: "link" | "secondary")}
	<form method="POST" action={formActions.undo} onsubmit={send("undo", from.reference)} class="shrink-0">
		{@render about(from.reference)}
		<!-- aurora-check-ignore part-restyled: a link at the edge of its line, and the link look has no flush setting -->
		<Button type="submit" size="sm" {variant} class={variant === "link" ? "px-0" : undefined} pending={pending === "undo"} aria-label="Take back: {from.what}">Take back</Button>
	</form>
{/snippet}

<!-- What became of the claim before: it stands outside the claim in front, on the line of the way back, and says "just"
     so that nobody takes it for this one's state. -->
{#snippet before()}
	{#if elsewhere}
		{@const { stale, decision, what } = elsewhere}
		<!-- Somebody was faster: one short paragraph, nothing is left to do. Otherwise that claim still waits, and the notice is louder.
		     Every refusal is said, the second one in the same words as well. -->
		{#key elsewhere}
			<div bind:this={refusalBox} class="mb-4 scroll-my-4">
				<Callout tone={stale ? "info" : "warn"} compact={stale} role="alert" title="{REFUSED[decision]}: {what}{stale ? "." : ""}" subtitle={elsewhere.message}>
					{#snippet actions()}
						{#if undoable && last}{@render takeBack(last, "secondary")}{:else}<Button size="sm" variant="secondary" href={elsewhere.href}>Open</Button>{/if}
					{/snippet}
				</Callout>
			</div>
		{/key}
	{:else if last}
		<div class="absolute end-0 top-0 flex h-8 max-w-[calc(100%-5.5rem)] items-center gap-2 text-meta text-ink-500">
			<!-- On the narrowest phones without "just", so that more of the claim's name fits. -->
			<p class="min-w-0 truncate first-letter:uppercase"><span class="@max-[21rem]:sr-only">Just&nbsp;</span>{SAID[last.kind].toLowerCase()}: {last.what}</p>
			{#if last.kind === "returned"}
				<!-- The note is on its way to the claimant: there is nothing to take back, only to look at. -->
				<!-- aurora-check-ignore part-restyled: a link at the edge of its line, and the link look has no flush setting -->
				<Button size="sm" variant="link" class="shrink-0 px-0" href={last.href} aria-label="Open {last.what}">Open</Button>
			{:else}
				{@render takeBack(last, "link")}
			{/if}
		</div>
	{/if}
{/snippet}

<!-- As high as the title that comes, so nothing under it moves. -->
{#snippet titleRoom()}<div class="flex h-[1lh] items-center text-title-s"><Skeleton class="w-24" label={null} /></div>{/snippet}

<!-- A heading and a card of rows, while they load. -->
{#snippet outline(place: string, rows: number)}
	<div class="{BLOCK} {place}">
		{@render titleRoom()}
		<div class="{CARD_SURFACE} px-(--card-pad) py-2">
			{#each { length: rows } as _, i (i)}<div class="py-2.5"><Skeleton label={null} /></div>{/each}
		</div>
	</div>
{/snippet}

<PageShell width="wide" bind:ref={shell}>
	{#if loading}
		<h1 class="sr-only">Review claims</h1>
		<div class={PAGE}>
			<div class={FRONT}>
				<PageHeader {back}>
					{#snippet trailing()}<Skeleton shape="block" class="h-15 w-48 md:h-7.5 md:w-64" label="Loading the next claim" />{/snippet}
					{#snippet figure()}<Skeleton shape="block" class="h-7.5 w-20" label={null} />{/snippet}
					{#snippet meta()}
						<span class="flex flex-col gap-1"><span class="flex h-5.5 items-center"><Skeleton lineRole="meta" class="w-40 md:w-96" label={null} /></span><Skeleton lineRole="meta" class="w-56 md:hidden" label={null} /></span>
					{/snippet}
				</PageHeader>
				<div class={CLAIM}>
					<div class="{BLOCK} @[60rem]:row-span-2">
						{@render titleRoom()}
						<div class="{CARD_SURFACE} p-(--card-pad)"><Skeleton shape="block" class="h-104 w-full" label={null} /></div>
					</div>
					{@render outline(FACTS, 5)}
					<div class="{BLOCK} {DECISION}">
						<div class="hidden @[60rem]:block">{@render titleRoom()}</div>
						<StickyActionBar desktop="static" staticFrom="@60rem" reserve>
							<div class="grid grid-cols-3 gap-2 @[34rem]:gap-3">
								{#each { length: 3 } as _, i (i)}<Skeleton shape="block" class="h-11" label={null} />{/each}
							</div>
						</StickyActionBar>
					</div>
				</div>
			</div>
			{@render outline(NEXT, 4)}
		</div>
	{:else if problem}
		<PageHeader {back} />
		<EmptyState character="words" headingLevel={1} title={problem.title} description={problem.description}>
			{#snippet action()}<Button onclick={again}>Try again</Button>{/snippet}
		</EmptyState>
	{:else if !claim}
		<!-- Through: what the round came to, and the one way on. Without a round there was nothing to decide. -->
		<div class="relative">
			{@render before()}
			<PageHeader {back} />
		</div>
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
	{:else}
		<div class={next.length > 0 ? PAGE : undefined}>
			<div class={next.length > 0 ? FRONT : "min-w-0"}>
				<div class="relative">
					{@render before()}
					<PageHeader title={claim.what} {back}>
						{#snippet figure()}<Money valueInCents={claim.amountCents} class="font-semibold" />{/snippet}
						{#snippet meta()}
							<!-- Where one stands comes first: it is the one fact that changes with every press. -->
							<span class="flex flex-wrap items-center gap-x-3 gap-y-1">
								<span class="font-medium text-ink-900 tabular-nums">{number(position)} of {number(total)}</span>
								<IdChip value={claim.reference} />
								<span>{claim.claimant.name} · <span class="whitespace-nowrap">sent {day(claim.sentAt)}</span></span>
							</span>
						{/snippet}
					</PageHeader>
					{#if (refusal && (refusal.stale || !(returnOpen && refusal.decision === "return"))) || claim.notices?.length}
						<!-- Over all columns, so their titles stay on one line. -->
						<div class="mb-8 flex flex-col gap-stack">
							{#if refusal?.stale}
								<!-- Nothing went wrong, somebody was faster. The way on stands where the decision stood. -->
								<div bind:this={refusalBox} class="scroll-my-4"><Callout tone="info" title="This claim already has an answer" subtitle={refusal.message} /></div>
							{:else if refusal && !(returnOpen && refusal.decision === "return")}
								<!-- A refused return is said in its dialog while that is open. -->
								<div bind:this={refusalBox} class="scroll-my-4">
									<Callout tone="critical" role={refusal === said ? "note" : undefined} title={REFUSED[refusal.decision]} subtitle={refusal.message} />
								</div>
							{/if}
							{#each claim.notices ?? [] as { title, detail, href, linkLabel }, i (i)}
								{#snippet look()}<Button size="sm" variant="secondary" {href}>{linkLabel ?? "Have a look"}</Button>{/snippet}
								<Callout tone="warn" role="note" {title} subtitle={detail} actions={href ? look : undefined} />
							{/each}
						</div>
					{/if}
				</div>

				<div class={CLAIM}>
					<section class="{BLOCK} @[60rem]:row-span-2" aria-labelledby="{uid}-receipt">
						<h2 id="{uid}-receipt" class={HEADING}>Receipt</h2>
						{#if claim.receipt}
							{@const { previewUrl, alt, name, href } = claim.receipt}
							<!-- One link: the whole receipt, never cut, with the file it opens under it. A total outside the frame is what a
							     reviewer sends back. Without a picture the file's line stands alone. -->
							<a {href} class="{CARD_SURFACE} flex flex-col overflow-clip focus-visible:focus-ring">
								{#if previewUrl}
									<span class="grid place-items-center bg-muted p-(--card-pad)">
										<img src={previewUrl} alt={alt ?? name} class="max-h-[60svh] w-auto max-w-full rounded-control @[60rem]:max-h-[70svh]" />
									</span>
								{/if}
								<span class="flex items-center gap-3 px-(--card-pad) py-3">
									{#if !previewUrl}<FileText class="size-5 shrink-0 text-ink-500" aria-hidden="true" />{/if}
									<span class="min-w-0 flex-1 text-body font-medium wrap-anywhere text-ink-900"><span class="sr-only">Open </span>{name}</span>
									<ArrowUpRight class="icon-sm shrink-0 text-ink-500" aria-hidden="true" />
								</span>
							</a>
						{:else}
							{#snippet request()}<Button size="sm" variant="secondary" disabled={pending !== null} onclick={() => ask(reason || ASK_FOR_RECEIPT)}>Ask for the receipt</Button>{/snippet}
							<!-- New with each claim, as the buttons of the decision are. -->
							{#key claim.reference}
								<Callout tone="warn" role="note" title="No receipt came with this claim" actions={decides ? request : undefined} />
							{/key}
						{/if}
					</section>

					<section class="{BLOCK} {FACTS}" aria-labelledby="{uid}-facts">
						<div class="flex items-baseline justify-between gap-4">
							<h2 id="{uid}-facts" class={HEADING}>The claim</h2>
							<DrillLink href={claim.href}>History</DrillLink>
						</div>
						<div class="{CARD_SURFACE} px-(--card-pad) py-2"><FactsTable rows={facts} /></div>
					</section>

					<!-- Last in the claim: the page's pinned foot, until its own column appears and it stands there. -->
					<section class="{BLOCK} {DECISION}" aria-labelledby="{uid}-decision">
						<!-- Its heading stands on one line with the receipt's, so the buttons start where the receipt does. In the pinned foot there is no line to keep. -->
						<h2 id="{uid}-decision" class="hidden {HEADING} @[60rem]:block">{decides ? "Your decision" : "Go on"}</h2>
						<StickyActionBar desktop="static" staticFrom="@60rem" reserve>
							<!-- The buttons belong to one claim: with the next one they are new, so nothing hands the focus back to an old press. -->
							{#key claim.reference}
								{#if decides}
									<!-- Three equal ones; a longer word takes more of the line, and one that finds no room starts a second. -->
									<div class="flex flex-wrap gap-2 *:min-w-fit *:flex-1 @[34rem]:justify-end @[34rem]:gap-3 @[34rem]:*:flex-none @[60rem]:*:flex-1">
										<form method="POST" action={formActions.later} onsubmit={send("later", claim.reference)} class="grid">
											{@render about(claim.reference)}
											<Button type="submit" variant="secondary" pending={pending === "later"}>Later</Button>
										</form>
										<!-- In a box as the other two are in their forms: a button's own padding would make it the widest. -->
										<div class="grid"><Button bind:ref={returnButton} variant="secondary" disabled={pending !== null} onclick={() => ask()}>Return</Button></div>
										<form bind:this={approval} method="POST" action={formActions.approve} onsubmit={send("approve", claim.reference)} class="grid">
											{@render about(claim.reference)}
											<Tooltip label="Approve and go on" shortcut={["mod", "enter"]}>
												{#snippet child({ props })}<Button {...props} type="submit" pending={pending === "approve"}>Approve</Button>{/snippet}
											</Tooltip>
										</form>
									</div>
								{:else}
									<form method="POST" action={formActions.later} onsubmit={send("later", claim.reference)} class="grid @[34rem]:flex @[34rem]:justify-end @[60rem]:grid @[60rem]:justify-stretch">
										{@render about(claim.reference)}
										<Button type="submit" pending={pending === "later"}>Next claim</Button>
									</form>
								{/if}
							{/key}
						</StickyActionBar>
					</section>
				</div>
			</div>

			{#if next.length > 0}
				<!-- Only where it has room of its own: below that it would push the claim in front away. No links: a queue is worked in its order. -->
				<aside class="{BLOCK} {NEXT}" aria-labelledby="{uid}-next">
					<h2 id="{uid}-next" class={HEADING}>Next in line</h2>
					<EntityList label="Next in line">
						{#each next as coming (coming.reference)}
							<EntityRow role="listitem" title={coming.what}>
								{#snippet meta()}<span>{coming.person}</span>{/snippet}
								{#snippet trailing()}<Money valueInCents={coming.amountCents} />{/snippet}
							</EntityRow>
						{/each}
					</EntityList>
				</aside>
			{/if}
		</div>
	{/if}
</PageShell>

<!-- Outside the page's own states: a dialog that closes while the next claim comes still hands on the focus. -->
<Dialog.Root bind:open={returnOpen}>
	<!-- aurora-check-ignore dialog-unsaved: a note given up is there again the next time this opens -->
	<Dialog.Content size="sm" pending={pending === "return"} dragToDismiss={false} returnFocus={() => {
		// Given up: back to the button that opened it, which a browser may not have focused. Otherwise on to what came.
		const words = landing;
		landing = null;
		return words === null && returnButton ? returnButton : land(words ?? "");
	}}>
		<Dialog.Header>
			<Dialog.Title>Return this claim?</Dialog.Title>
			<Dialog.Description>{asked?.claimant.name.split(" ")[0]} gets your note by email and can send the claim again.</Dialog.Description>
		</Dialog.Header>
		<Dialog.Body>
			<div class="flex flex-col gap-stack">
				{#if refusal?.decision === "return" && !refusal.stale}<Callout tone="critical" title={REFUSED[refusal.decision]} subtitle={refusal.message} />{/if}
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

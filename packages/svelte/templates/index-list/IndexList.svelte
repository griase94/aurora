<!--
	A list of records: search, filters, sort, a way on past the first page, and
	a bulk action over picked rows. Here: the expense claims people handed in,
	for the staff who check them.

	The screen fetches nothing. The route creates `query` with
	`createListQuery(CLAIMS_LIST, url, result, { navigate })` and answers it from
	its `load`; search, filters, sort and page live in the URL. Only the picked
	rows are the screen's own state, and only rows on screen can be picked:
	nobody approves a claim they have not seen.
-->
<script lang="ts" module>
	import type { ResultStatus } from "@aurora/svelte/list-query";

	/** What the list's last load said; `loading` before the first answer. */
	export type ListStatus = ResultStatus | "loading";

	/**
	 * Approves the claims with these ids and answers when that is done: `false`,
	 * or a rejection, says they were not approved; anything else says they were.
	 * It returns the promise of the approval itself, never nothing: the screen
	 * says "approved" the moment it resolves.
	 */
	export type ApproveClaims = (ids: string[]) => Promise<void | boolean>;
</script>

<script lang="ts">
	import { onDestroy, untrack } from "svelte";
	import { Button } from "@aurora/svelte/button";
	import { Checkbox } from "@aurora/svelte/checkbox";
	import { useAurora } from "@aurora/svelte/context";
	import { formatInstant } from "@aurora/svelte/date";
	import { EmptyState } from "@aurora/svelte/empty-state";
	import { EntityList, EntityRow } from "@aurora/svelte/entity-row";
	import { IdChip } from "@aurora/svelte/id-chip";
	import {
		activeFilterItems,
		countNoun,
		formatCount,
		Highlight,
		isUnfiltered,
		LIST_QUERY_PARTS,
		ListContinuation,
		NoResults,
		pageSizeOf,
		pageSizesOf,
		tokenize,
		useListFormat,
		type FacetOption,
		type ListQueryController,
		type ListQuerySnapshot,
	} from "@aurora/svelte/list-query";
	import { ListHead, PRIMARY_COMPACT, PRIMARY_LABEL, SortButton, type ToolbarAction } from "@aurora/svelte/list-toolbar";
	import { formatMoney, Money } from "@aurora/svelte/money-display";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { toast } from "@aurora/svelte/toast";
	import Download from "@lucide/svelte/icons/download";
	import FileX from "@lucide/svelte/icons/file-x";
	import ListChecks from "@lucide/svelte/icons/list-checks";
	import Plus from "@lucide/svelte/icons/plus";
	import ApproveBar, { type ApproveSelection } from "./ApproveBar.svelte";
	import { CLAIM_STATUS, claimsContext, isWaiting, NO_RECEIPT, WAITING, type Claim } from "./claims-list.js";

	let {
		query,
		status = "ok",
		onretry,
		people = [],
		newHref,
		detailHref,
		onapprove,
		approving = false,
		picked,
		onexport,
		today,
	}: {
		/** The live list query the route created with `createListQuery`. */
		query: ListQueryController<Claim>;
		/** What the last load said: `loading` before the first answer, `error` or `offline` when it failed. */
		status?: ListStatus;
		/** Load again after a failure. While the promise it returns is open, the retry shows it is busy. */
		onretry?: () => void | Promise<void>;
		/** Everyone who handed in a claim, for the person filter (`claimantOptions`). */
		people?: readonly FacetOption[];
		/** Where a new claim starts: the screen's one primary action. */
		newHref: string;
		/** The record a row opens. */
		detailHref: (claim: Claim) => string;
		/**
		 * Approve the claims ticked on screen. Once it answers, the screen says
		 * how many were approved and closes the selection; the route brings the
		 * list up to date. When it answers `false` or rejects, the selection stays
		 * and the screen says so. Left out, nothing can be picked.
		 */
		onapprove?: ApproveClaims;
		/**
		 * An approval that was started elsewhere is on its way (one that began
		 * before this screen was mounted again, say): the bar is busy and nothing
		 * can be ticked. It never stands in for the promise `onapprove` returns,
		 * which the screen tracks itself.
		 */
		approving?: boolean;
		/**
		 * Claims already picked when the screen opens; an empty array opens the
		 * selection with none. Ids that are not on screen once the rows are in
		 * are dropped.
		 */
		picked?: readonly string[];
		/** Export what the filters show. Left out, there is no export. */
		onexport?: () => void;
		/** Today as an ISO day in the organisation's time zone, for "this month" and dates typed without a year. */
		today?: string;
	} = $props();

	const aurora = useAurora();
	const format = useListFormat();
	const ctx = $derived(claimsContext(today));
	const day = (iso: string) => formatInstant(iso, { locale: aurora.locale, timeZone: aurora.timeZone, hourCycle: aurora.hourCycle, dateStyle: "medium" });
	const money = (cents: number) => formatMoney(cents, "auto", { locale: aurora.locale, currency: aurora.currency });

	let snap = $state.raw<ListQuerySnapshot<Claim>>(untrack(() => query.get()));
	const rows = $derived(snap.result.rows);
	const options = $derived({ claimant: people });
	const tokens = $derived(tokenize(snap.live.q, ctx));

	const loading = $derived(status === "loading");
	/** Nothing was ever handed in: the first use, not a filter's answer. */
	const firstUse = $derived(status === "ok" && snap.result.totalAll === 0);
	/** The first load failed: there is no last loaded list to show under the notice. */
	const failed = $derived((status === "error" || status === "offline") && snap.result.totalAll === 0);
	/** Nothing to search, filter, sort or pick. */
	const bare = $derived(firstUse || failed);

	let retrying = $state(false);
	async function retry() {
		retrying = true;
		try {
			await onretry?.();
		} finally {
			retrying = false;
		}
	}

	// ── picking claims ─────────────────────────────────────────────────────
	let selecting = $state(untrack(() => picked !== undefined));
	let ids = $state.raw<readonly string[]>(untrack(() => picked ?? []));
	let submitting = $state(false);
	const busy = $derived(approving || submitting);

	const pickable = $derived(rows.filter(isWaiting));
	const chosen = $derived(pickable.filter((claim) => ids.includes(claim.id)));
	const everyOne = $derived(pickable.length > 0 && chosen.length === pickable.length);

	$effect(() =>
		query.subscribe((next) =>
			untrack(() => {
				snap = next;
				// A claim that left the screen leaves the selection: a page link, a sort or a
				// filter can do that, "show more" never does. Before the rows are in (a first
				// load on its way, or one that failed) there is nothing to compare the picks with.
				if (loading || failed || next.pending) return;
				const kept = chosen.map((claim) => claim.id);
				// A refusal's notice says the selection is still here: not once a pick is gone.
				if (kept.length < ids.length) retract();
				ids = kept;
			}),
		),
	);

	function toggle(id: string, on: boolean) {
		const now = chosen.map((claim) => claim.id);
		ids = on ? [...now, id] : now.filter((other) => other !== id);
	}
	function toggleAll() {
		if (busy) return;
		ids = everyOne ? [] : pickable.map((claim) => claim.id);
	}
	/** The notice of a refused approval. It stays until closed, so the screen takes it back when it stops being true. */
	let refusal: string | undefined;
	function retract() {
		if (refusal) toast.dismiss(refusal);
		refusal = undefined;
	}
	/** The screen was left; an approval may still be on its way and will say how it ended. */
	let gone = false;
	onDestroy(() => {
		gone = true;
		retract();
	});
	function close() {
		retract();
		selecting = false;
		ids = [];
	}
	/** The exit and Escape. An approval on its way is not left behind. */
	function leave() {
		if (!busy) close();
	}
	async function approve() {
		if (busy || chosen.length === 0) return;
		const claims = chosen;
		retract();
		submitting = true;
		let approved: boolean;
		try {
			approved = (await onapprove?.(claims.map((claim) => claim.id))) !== false;
		} catch {
			approved = false;
		}
		submitting = false;
		if (approved) {
			close();
			toast.success(`${countNoun(claims.length, snap.def.noun, format)} approved`);
		} else {
			// Not the person's doing and not to be missed: it stays until closed. A filter or a
			// reload may have taken picks off the screen meanwhile, or the screen was left; then
			// it does not say they are here.
			const here = new Set(chosen.map((claim) => claim.id));
			const kept = !gone && claims.every((claim) => here.has(claim.id));
			// aurora-check-ignore toast-critical: a refused approval must not pass unseen; the next try closes it
			refusal = toast.critical(`${claims.length === 1 ? "The claim was" : "The claims were"} not approved.${kept ? " Your selection is still here." : ""}`);
		}
	}

	const selection = $derived<ApproveSelection | null>(
		selecting && onapprove && !loading && !bare
			? {
					count: chosen.length,
					pickedCents: chosen.reduce((sum, claim) => sum + claim.amountCents, 0),
					missingProof: chosen.filter((claim) => claim.missingProof).length,
					pickable: pickable.length,
					// The box reaches the rows on screen, and says so when the list goes on.
					allOpenLabel: `All ${formatCount(pickable.length, aurora.locale)} ${rows.length < snap.result.total ? "on this page" : "waiting"}`,
					allOpenChecked: everyOne,
					allOpenDisabled: pickable.length === 0 || busy,
					onToggleAllOpen: toggleAll,
					approving: busy,
					onApprove: approve,
					onExit: leave,
				}
			: null,
	);

	/** What was last true of the whole list: it stands while an answer is on its way, so a sort or a page link does not blink it. */
	let lastWaitingFact = "";
	/** "18 waiting for approval, €4,579.40", while nothing narrows the list. */
	const waitingFact = $derived.by(() => {
		if (!isUnfiltered(snap.live)) return "";
		if (snap.pending) return lastWaitingFact;
		const counts = snap.result.facetCounts?.["status"];
		const n = counts ? WAITING.reduce((sum, status) => sum + (counts[status] ?? 0), 0) : 0;
		const cents = typeof snap.result.sumCents === "number" ? snap.result.sumCents : 0;
		const fact = n > 0 ? `${formatCount(n, aurora.locale)} waiting for approval${cents ? `, ${money(cents)}` : ""}` : cents ? `${money(cents)} waiting for approval` : "";
		lastWaitingFact = fact;
		return fact;
	});

	const actions = $derived<ToolbarAction[]>([
		// While the first claims load the tools stand where they will be, switched off.
		...(onapprove ? [{ id: "claims-select", label: "Select", icon: ListChecks, onclick: () => (selecting = true), inlineFrom: "lg" as const, ariaLabel: "Select claims to approve", disabled: loading }] : []),
		...(onexport ? [{ id: "claims-export", label: "Export", icon: Download, onclick: onexport, inlineFrom: "never" as const, disabled: loading }] : []),
	]);
	const sorts = $derived((snap.def.sort ?? []).map((s) => ({ value: s.key, label: s.label, effect: s.effect })));
</script>

<!-- One node at every width. In the head a phone draws it as a square beside the title and keeps its word for screen readers. -->
{#snippet newClaim()}
	<Button href={newHref} class={PRIMARY_COMPACT}><Plus aria-hidden="true" /><span class={PRIMARY_LABEL}>New claim</span></Button>
{/snippet}

{#snippet sort(placement: "row" | "bar")}
	<SortButton
		{placement}
		look="pill"
		options={sorts}
		value={snap.state.sort ?? snap.def.defaultSort?.key ?? ""}
		dir={snap.state.sort ? snap.state.dir : snap.def.defaultSort?.dir}
		onValueChange={(key) => query.setSort(key)}
		testId="claims-sort"
		aria-label="Sort claims"
	/>
{/snippet}

<PageShell>
	<ListHead
		title="Claims"
		sticky={false}
		primary={bare || selection ? undefined : newClaim}
		primaryPlacement="square"
		query={bare
			? undefined
			: {
					query,
					parts: LIST_QUERY_PARTS,
					ctx,
					options,
					status: status === "loading" ? "ok" : status,
					onRetry: onretry ? retry : undefined,
					retrying,
					disabled: loading,
					// The line under the title says both while nothing narrows the list.
					headCount: true,
					sumUnfiltered: false,
				}}
		sort={bare ? undefined : sort}
		actions={bare ? [] : actions}
		selectionBar={ApproveBar}
		{selection}
	>
		{#snippet meta()}
			<!-- The line holds its room from the first paint, so the head does not move when the claims arrive
			     (on the narrowest phones the facts take a second line). -->
			{#if loading}
				<span data-meta-fact>Loading claims</span>
			{:else if snap.result.totalAll > 0}
				<span data-meta-fact>{countNoun(snap.result.totalAll, snap.def.noun, format)}</span>
				{#if waitingFact}<span data-meta-fact>{waitingFact}</span>{/if}
			{/if}
		{/snippet}

		{#if loading}
			<EntityList label="Claims" loading />
		{:else if firstUse}
			<EmptyState
				headingLevel={2}
				title="No claims yet"
				description="When someone pays for something on the organisation's behalf, their claim is listed here to be checked and paid back."
			>
				{#snippet action()}{@render newClaim()}{/snippet}
			</EmptyState>
		{:else if failed}
			<!-- A failure is no first use: words and the retry, without the picture. The retry is the one
			     lit thing here, so the head keeps "New claim" back. -->
			<EmptyState
				headingLevel={2}
				character="words"
				title="The claims could not be loaded"
				description={status === "offline" ? "You are offline. Try again once you are back online." : "Try again in a moment."}
			>
				{#snippet action()}
					{#if onretry}<Button loading={retrying} onclick={retry}>Try again</Button>{/if}
				{/snippet}
			</EmptyState>
		{:else if rows.length > 0}
			<EntityList label="Claims">
				{#each rows as claim (claim.id)}
					{@const on = selecting && chosen.includes(claim)}
					{#snippet box()}
						<!-- Lifted over the row, as every control in one is. -->
						<span class="pointer-events-auto relative z-20 flex">
							<Checkbox
								checked={on}
								disabled={!isWaiting(claim) || busy}
								label="Select {claim.what}, {claim.reference}"
								onCheckedChange={(checked) => toggle(claim.id, checked)}
							/>
						</span>
					{/snippet}
					<EntityRow
						role="listitem"
						title={claim.what}
						href={selection ? undefined : detailHref(claim)}
						ariaLabel="Open {claim.what}, {claim.reference}"
						leading={selection ? box : undefined}
					>
						{#snippet titleContent()}<Highlight text={claim.what} {tokens} />{/snippet}
						{#snippet meta()}
							<!-- Who and when lead: that is what people look a claim up by. -->
							<span><Highlight text={claim.person} {tokens} /></span>
							<span class="tabular-nums">{day(claim.submittedAt)}</span>
							<!-- On a phone the status ends this line, so the reference comes only when someone searches: it may be what they typed. The row's name says it to a screen reader at every width. -->
							<IdChip value={claim.reference} class={tokens.length > 0 ? undefined : "max-[30rem]:hidden"} />
						{/snippet}
						{#snippet trailing()}
							{@const state = CLAIM_STATUS[claim.status]}
							{#if claim.missingProof}
								<StatusPill tone="warn">{#snippet icon()}<FileX />{/snippet}{NO_RECEIPT}</StatusPill>
							{/if}
							<StatusPill tone={state.settled ? "neutral" : state.tone} markTone={state.tone}>{state.label}</StatusPill>
							<Money valueInCents={claim.amountCents} />
						{/snippet}
					</EntityRow>
				{/each}
			</EntityList>
			<ListContinuation
				total={snap.result.total}
				shown={rows.length}
				pageSize={pageSizeOf(snap.def, snap.state)}
				page={snap.result.page}
				from={snap.result.from}
				hasMore={snap.result.hasMore}
				onMore={() => query.more()}
				appendMore
				pageHref={(page) => query.hrefFor({ ...snap.state, page, from: undefined })}
				onPage={(page) => query.setPage(page)}
				pageSizes={pageSizesOf(snap.def)}
				onPageSize={(size) => query.setPageSize(size)}
				pending={snap.pending}
				noun={snap.def.noun}
			/>
			{#if selection}
				<!-- The last rows scroll clear of the docked bar, which publishes its height. -->
				<div aria-hidden="true" class="h-(--au-selection-bar-dock-h,0px)"></div>
			{/if}
		{:else if snap.result.totalAll > 0}
			<NoResults
				headingLevel={2}
				underQueryRow
				def={snap.def}
				q={snap.live.q}
				items={activeFilterItems(snap.def, snap.live, options, { format })}
				result={snap.result}
				onRemove={(key) => (key === "q" ? (query.setDraft(""), query.flushSearch()) : query.setFilter(key, null))}
				onReset={() => query.reset()}
				onRelax={(key) => query.setFilter(key, null)}
			/>
		{/if}
	</ListHead>
</PageShell>

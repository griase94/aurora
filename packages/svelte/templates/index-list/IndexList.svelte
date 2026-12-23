<!--
	A list of records: search, filters, sort, a way on past the first page, and
	a bulk action over picked rows. Here: the expense claims people handed in,
	for the staff who check them.

	The screen fetches nothing. The route creates `query` with
	`createListQuery(CLAIMS_LIST, url, result, { navigate })` and answers it from
	its `load`; search, filters, sort and page live in the URL. Only the picked
	rows are the screen's own state.
-->
<script lang="ts" module>
	import type { ResultStatus } from "@aurora/svelte/list-query";

	/** What the list's last load said; `loading` before the first answer. */
	export type ListStatus = ResultStatus | "loading";
</script>

<script lang="ts">
	import { untrack } from "svelte";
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
		sameQuery,
		tokenize,
		useListFormat,
		type FacetOption,
		type ListQueryController,
		type ListQuerySnapshot,
	} from "@aurora/svelte/list-query";
	import { ListHead, SortButton, type ToolbarAction } from "@aurora/svelte/list-toolbar";
	import { formatMoney, Money } from "@aurora/svelte/money-display";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import Download from "@lucide/svelte/icons/download";
	import ListChecks from "@lucide/svelte/icons/list-checks";
	import Plus from "@lucide/svelte/icons/plus";
	import ReceiptText from "@lucide/svelte/icons/receipt-text";
	import ApproveBar, { type ApproveSelection } from "./ApproveBar.svelte";
	import { CLAIM_STATUS, claimsContext, isWaiting, WAITING, type Claim } from "./claims-list.js";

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
		 * Approve the picked claims. `all`: every waiting claim the filters match,
		 * of which `ids` are the ones on screen. The route reports the outcome;
		 * the selection closes once this resolves. Left out, nothing can be picked.
		 */
		onapprove?: (ids: string[], all: boolean) => void | Promise<void>;
		/** An approval is on its way. */
		approving?: boolean;
		/** Claims already picked when the screen opens; an empty array opens the selection with none. */
		picked?: readonly string[];
		/** Export what the filters show. Left out, there is no export. */
		onexport?: () => void;
		/** Today as an ISO day in the organisation's time zone, for "this month" and dates typed without a year. */
		today?: string;
	} = $props();

	const aurora = useAurora();
	const format = useListFormat();
	const ctx = $derived(claimsContext(today));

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
	/** Every waiting claim the filters match, also those on later pages. */
	let all = $state(false);

	const pickable = $derived(rows.filter(isWaiting));
	const chosen = $derived(all ? pickable : pickable.filter((claim) => ids.includes(claim.id)));
	/** How many waiting claims the filters match, over every page: from the status filter's own counts. */
	const waitingTotal = $derived.by(() => {
		const counts = snap.result.facetCounts?.["status"];
		if (!counts) return pickable.length;
		const filter = snap.live.filters["status"];
		const inView = filter?.kind === "enum" ? WAITING.filter((s) => filter.values.includes(s)) : WAITING;
		return inView.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
	});
	const count = $derived(all ? waitingTotal : chosen.length);
	const everyOne = $derived(count > 0 && count >= waitingTotal);
	const waitingCents = $derived(typeof snap.result.sumCents === "number" ? snap.result.sumCents : undefined);

	$effect(() =>
		query.subscribe((next) =>
			untrack(() => {
				// A new question ends "all"; a row that left the screen leaves the selection.
				if (!sameQuery(next.def, next.live, snap.live)) all = false;
				snap = next;
				if (!all) ids = chosen.map((claim) => claim.id);
			}),
		),
	);

	function toggle(id: string, on: boolean) {
		const now = chosen.map((claim) => claim.id);
		all = false;
		ids = on ? [...now, id] : now.filter((other) => other !== id);
	}
	function toggleAll() {
		const take = !everyOne;
		all = take && waitingTotal > pickable.length;
		ids = take ? pickable.map((claim) => claim.id) : [];
	}
	function leave() {
		selecting = false;
		all = false;
		ids = [];
	}
	async function approve() {
		await onapprove?.(
			chosen.map((claim) => claim.id),
			all,
		);
		leave();
	}

	const selection = $derived<ApproveSelection | null>(
		selecting && onapprove && !loading && !bare
			? {
					count,
					pickedCents: all ? waitingCents : chosen.reduce((sum, claim) => sum + claim.amountCents, 0),
					allOpenLabel: `All ${formatCount(waitingTotal, aurora.locale)} waiting`,
					allOpenChecked: everyOne,
					allOpenDisabled: waitingTotal === 0,
					onToggleAllOpen: toggleAll,
					approving,
					onApprove: approve,
					onExit: leave,
				}
			: null,
	);

	const actions = $derived<ToolbarAction[]>([
		...(onapprove ? [{ id: "claims-select", label: "Select", icon: ListChecks, onclick: () => (selecting = true), inlineFrom: "lg" as const, ariaLabel: "Select claims to approve" }] : []),
		...(onexport ? [{ id: "claims-export", label: "Export", icon: Download, onclick: onexport, inlineFrom: "never" as const }] : []),
	]);
	const sorts = $derived((snap.def.sort ?? []).map((s) => ({ value: s.key, label: s.label, effect: s.effect })));

	const day = (iso: string) => formatInstant(iso, { locale: aurora.locale, timeZone: aurora.timeZone, hourCycle: aurora.hourCycle, dateStyle: "medium" });
	const money = (cents: number) => formatMoney(cents, "auto", { locale: aurora.locale, currency: aurora.currency });
</script>

{#snippet newClaim()}
	<Button href={newHref}><Plus aria-hidden="true" />New claim</Button>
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

<ListHead
		title="Claims"
		primary={firstUse || selection ? undefined : newClaim}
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
		sort={bare || loading ? undefined : sort}
		actions={bare || loading ? [] : actions}
		selectionBar={ApproveBar}
		{selection}
	>
		{#snippet meta()}
			{#if snap.result.totalAll > 0 && !loading}
				<span data-meta-fact>{countNoun(snap.result.totalAll, snap.def.noun, format)}</span>
				{#if waitingCents && isUnfiltered(snap.live)}
					<span data-meta-fact>{money(waitingCents)} waiting</span>
				{/if}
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
				{#snippet icon()}<ReceiptText />{/snippet}
				{#snippet action()}{@render newClaim()}{/snippet}
			</EmptyState>
		{:else if failed}
			<EmptyState
				headingLevel={2}
				title="The claims could not be loaded"
				description={status === "offline" ? "You are offline. Try again once you are back online." : "Nothing is lost. Try again in a moment."}
			>
				{#snippet action()}
					{#if onretry}<Button variant="secondary" loading={retrying} onclick={retry}>Try again</Button>{/if}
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
								disabled={!isWaiting(claim) || approving}
								label="Select {claim.what}"
								onCheckedChange={(checked) => toggle(claim.id, checked)}
							/>
						</span>
					{/snippet}
					<EntityRow
						role="listitem"
						title={claim.what}
						href={selection ? undefined : detailHref(claim)}
						leading={selection ? box : undefined}
						data-selected={on ? "" : undefined}
					>
						{#snippet titleContent()}<Highlight text={claim.what} {tokens} />{/snippet}
						{#snippet meta()}
							<IdChip value={claim.reference} />
							<span><Highlight text={claim.person} {tokens} /></span>
							<span class="tabular-nums">{day(claim.submittedAt)}</span>
							{#if claim.missingProof}<StatusPill tone="warn">No receipt</StatusPill>{/if}
						{/snippet}
						{#snippet trailing()}
							{@const state = CLAIM_STATUS[claim.status]}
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

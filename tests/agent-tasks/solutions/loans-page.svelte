<script lang="ts">
	import { untrack } from "svelte";
	import { page } from "$app/state";
	import { useAurora } from "@aurora/svelte/context";
	import { formatInstant, hourCycleOf } from "@aurora/svelte/date";
	import { EmptyState } from "@aurora/svelte/empty-state";
	import { EntityList, EntityRow } from "@aurora/svelte/entity-row";
	import {
		activeFilterItems,
		createListQuery,
		LIST_QUERY_PARTS,
		ListContinuation,
		NoResults,
		pageSizeOf,
		pageSizesOf,
		useListFormat,
	} from "@aurora/svelte/list-query";
	import { ListHead, SortButton } from "@aurora/svelte/list-toolbar";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { sveltekitRouter } from "@aurora/svelte/sveltekit";
	import { LOAN_STATUS, LOANS_LIST } from "$lib/loans-list";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();

	const aurora = useAurora();
	const format = useListFormat();
	const day = (iso: string) =>
		formatInstant(iso, {
			locale: aurora.locale,
			timeZone: aurora.timeZone,
			hourCycle: hourCycleOf(aurora.locale),
			dateStyle: "medium",
		});

	const query = untrack(() =>
		createListQuery(LOANS_LIST, page.url, data.result, {
			navigate: (href, { replace }) =>
				sveltekitRouter.goto(href, { replaceState: replace, keepFocus: true, noScroll: true }),
		}),
	);
	$effect(() => query.update(page.url, data.result));

	const rows = $derived($query.result.rows);
	const sorts = (LOANS_LIST.sort ?? []).map((s) => ({ value: s.key, label: s.label, effect: s.effect }));
</script>

<svelte:head><title>Loans · Toolshed</title></svelte:head>

{#snippet sort(placement: "row" | "bar")}
	<SortButton
		{placement}
		testId="loans-sort"
		options={sorts}
		value={$query.state.sort ?? "due"}
		dir={$query.state.sort ? $query.state.dir : "asc"}
		onValueChange={(key) => query.setSort(key)}
		aria-label="Sort loans"
	/>
{/snippet}

<main class="mx-auto max-w-4xl px-4 py-6">
	<ListHead title="Loans" query={{ query, parts: LIST_QUERY_PARTS }} {sort}>
		{#if rows.length > 0}
			<EntityList label="Loans">
				{#each rows as loan (loan.id)}
					<EntityRow role="listitem" title={loan.borrower}>
						{#snippet meta()}
							<span>{loan.tool}</span>
							<span class="tabular-nums">Due {day(loan.due)}</span>
						{/snippet}
						{#snippet trailing()}
							<StatusPill tone={LOAN_STATUS[loan.status].tone}>{LOAN_STATUS[loan.status].label}</StatusPill>
						{/snippet}
					</EntityRow>
				{/each}
			</EntityList>
			<ListContinuation
				total={$query.result.total}
				shown={rows.length}
				pageSize={pageSizeOf(LOANS_LIST, $query.state)}
				page={$query.result.page}
				from={$query.result.from}
				hasMore={$query.result.hasMore}
				onMore={() => query.more()}
				pageHref={(n) => query.hrefFor({ ...$query.state, page: n, from: undefined })}
				onPage={(n) => query.setPage(n)}
				pageSizes={pageSizesOf(LOANS_LIST)}
				onPageSize={(size) => query.setPageSize(size)}
				pending={$query.pending}
				noun={LOANS_LIST.noun}
			/>
		{:else if $query.result.totalAll > 0}
			<NoResults
				headingLevel={2}
				underQueryRow
				def={LOANS_LIST}
				q={$query.live.q}
				items={activeFilterItems(LOANS_LIST, $query.live, {}, { format })}
				result={$query.result}
				onRemove={(key) => (key === "q" ? (query.setDraft(""), query.flushSearch()) : query.setFilter(key, null))}
				onReset={() => query.reset()}
				onRelax={(key) => query.setFilter(key, null)}
			/>
		{:else}
			<EmptyState headingLevel={2} title="No loans yet" description="A loan is listed here once a tool is handed out." />
		{/if}
	</ListHead>
</main>

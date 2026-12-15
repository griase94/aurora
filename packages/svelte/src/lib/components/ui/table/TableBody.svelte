<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { TableBodyState, TableColumnFacts } from "./types.js";

	export type TableBodyProps = WithElementRef<
		Omit<HTMLAttributes<HTMLTableSectionElement>, "children">
	> & {
		/**
		 * `ready` shows the rows (default); `loading` shows skeleton rows while
		 * there is no data yet; `empty` shows the empty row.
		 */
		state?: TableBodyState;
		/** How many skeleton rows `loading` shows; default 5. */
		skeletonRows?: number;
		/** A group heading row above the body's rows ("March"). */
		label?: string;
		/** What the empty row shows; the table's own words when absent. */
		empty?: Snippet;
		/** The rows. */
		children?: Snippet;
	};

	/** A skeleton bar's width in rem: shaped by the column, the same on every load. */
	function barRem(facts: TableColumnFacts, row: number, col: number): number {
		if (facts.numeric) return 2.5 + ((row * 7 + col) % 3) * 0.75;
		if (col === 0) return 7 + ((row * 5) % 6) * 1.25;
		return 4 + ((row * 3 + col) % 4);
	}
</script>

<script lang="ts">
	/** Table.Body: a group of rows, with its loading, empty and failed states. */
	import { onDestroy, onMount, untrack } from "svelte";
	import { cn } from "../../../utils.js";
	import TableFailure from "./TableFailure.svelte";
	import { setBodyContext, useTable } from "./context.js";

	let {
		ref = $bindable(null),
		class: className,
		state: bodyState = "ready",
		skeletonRows = 5,
		label,
		empty,
		children,
		...rest
	}: TableBodyProps = $props();

	const table = useTable();
	// Rows register as they mount. Until the body is mounted (and on the
	// server) a ready body counts as holding rows, as it did before.
	let rows = $state(0);
	let mounted = $state(false);
	onMount(() => {
		mounted = true;
	});
	setBodyContext({
		addRow() {
			untrack(() => rows++);
			return () => untrack(() => rows--);
		},
	});
	const body = table.registerBody(() =>
		bodyState === "ready" && mounted && rows === 0 ? "empty" : bodyState,
	);
	onDestroy(body.unregister);

	const columns = $derived(table.columns);
	const span = $derived(Math.max(1, columns.length));
	const failed = $derived(table.failedBody === body.key && !!table.error);
	const skeleton = $derived(
		Array.from({ length: Math.max(0, skeletonRows) }, (_, i) => i),
	);
</script>

<tbody
	bind:this={ref}
	data-slot="table-body"
	data-state={bodyState}
	class={cn(className)}
	{...rest}
>
	{#if label}
		<tr data-slot="table-group">
			<th scope="colgroup" colspan={span}>{label}</th>
		</tr>
	{/if}
	{#if failed && table.error}
		<tr data-slot="table-error-row">
			<td colspan={span}>
				<TableFailure
					error={table.error}
					onRetry={table.onRetry}
					words={table.words}
				/>
			</td>
		</tr>
		<!-- A ready body's rows still render: rows that arrive end the failure. -->
		{#if bodyState === "ready"}{@render children?.()}{/if}
	{:else if bodyState === "loading"}
		{#each skeleton as i (i)}
			<tr data-slot="table-skeleton-row" aria-hidden="true">
				{#each columns as facts, c (c)}
					<td
						data-align={facts.align ?? (facts.numeric ? "end" : "start")}
						data-pin={facts.pin}
					>
						<!-- min(…, 100%): the bar never widens its column. -->
						<span
							data-slot="table-skeleton-bar"
							style:inline-size="min({barRem(facts, i, c)}rem, 100%)"
						></span>
					</td>
				{/each}
			</tr>
		{/each}
	{:else if bodyState === "empty"}
		<tr data-slot="table-empty">
			<td colspan={span}>
				{#if empty}{@render empty()}{:else}{table.words.empty}{/if}
			</td>
		</tr>
	{:else}
		{@render children?.()}
	{/if}
</tbody>

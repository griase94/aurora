<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLTdAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { TableAlign, TablePin, TableWrap } from "./types.js";

	export type TableCellProps = WithElementRef<
		Omit<HTMLTdAttributes, "children" | "align">
	> & {
		/** The column's key: the cell inherits its head's facts; a prop here wins. */
		column?: string;
		/** Where the content stands; inherited from the column. */
		align?: TableAlign;
		/** Figures: tabular digits at the end; inherited from the column. */
		numeric?: boolean;
		/** How long text behaves; inherited from the column. */
		wrap?: TableWrap;
		/** Keeps the cell in view while the table scrolls sideways; inherited from the column. */
		pin?: TablePin;
		/** The value. Without it the cell shows the no-value dash, and says so to a screen reader. */
		children?: Snippet;
	};
</script>

<script lang="ts">
	/** Table.Cell: one value, set by its column's facts. */
	import { cn } from "../../../utils.js";
	import { useTable } from "./context.js";

	let {
		ref = $bindable(null),
		class: className,
		column,
		align,
		numeric,
		wrap,
		pin,
		children,
		...rest
	}: TableCellProps = $props();

	const table = useTable();
	const facts = $derived(table.facts(column));
	const isNumeric = $derived(numeric ?? facts?.numeric ?? false);
	const at = $derived(align ?? facts?.align ?? (isNumeric ? "end" : "start"));
	const how = $derived(wrap ?? facts?.wrap);
</script>

<td
	bind:this={ref}
	data-slot="table-cell"
	data-align={at}
	data-numeric={isNumeric ? "" : undefined}
	data-wrap={how}
	data-pin={pin ?? facts?.pin}
	class={cn(className)}
	{...rest}
>
	{#if children}
		{#if how === "truncate"}
			<span data-slot="table-cell-text">{@render children()}</span>
		{:else}
			{@render children()}
		{/if}
	{:else}
		<span data-slot="table-empty-value" aria-hidden="true">–</span><span
			class="sr-only">{table.words.noValue}</span
		>
	{/if}
</td>

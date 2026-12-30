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
		/**
		 * Whether a press on the cell opens its row, where the row header leads
		 * somewhere; default `true`. `false` for a cell of controls (a
		 * checkbox, a menu), so a near miss beside them does nothing.
		 */
		opensRow?: boolean;
		/** The value. Without it the cell shows the no-value dash, and says so to a screen reader. */
		children?: Snippet;
	};
</script>

<script lang="ts">
	/**
	 * Table.Cell: one value, set by its column's facts. In a linked row it
	 * lays the row's link over its content; its own controls stand above it.
	 */
	import { cn } from "../../../utils.js";
	import { useRow, useTable } from "./context.js";
	import { cutText } from "./cut-text.js";
	import { pressMark } from "./row-use.js";

	let {
		ref = $bindable(null),
		class: className,
		column,
		align,
		numeric,
		wrap,
		pin,
		opensRow = true,
		children,
		...rest
	}: TableCellProps = $props();

	const table = useTable();
	const row = useRow();
	const facts = $derived(table.facts(column));
	const isNumeric = $derived(numeric ?? facts?.numeric ?? false);
	const at = $derived(align ?? facts?.align ?? (isNumeric ? "end" : "start"));
	const how = $derived(wrap ?? facts?.wrap);
</script>

<td
	bind:this={ref}
	data-slot="table-cell"
	data-row-cell
	data-align={at}
	data-numeric={isNumeric ? "" : undefined}
	data-wrap={how}
	data-pin={pin ?? facts?.pin}
	data-keeps-click={opensRow ? undefined : ""}
	data-press={pressMark(rest)}
	class={cn(className)}
	{...rest}
>
	{#if row.link && opensRow}
		<!-- The row header holds the link people hear and tab to; this one is the
		     pointer's, and hands on the focus a press gives it. -->
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the row header's caller-supplied href -->
		<a {...row.link.attrs} href={row.link.href} data-slot="table-cell-link" class="table-cell-link" aria-hidden="true" tabindex={-1} onfocus={row.link.focus}></a>
	{/if}
	{#if children}
		{#if how === "truncate-middle"}
			<span {@attach cutText} data-slot="table-cell-text" data-cut="middle"><span>{@render children()}</span></span>
		{:else if how === "truncate"}
			<span {@attach cutText} data-slot="table-cell-text">{@render children()}</span>
		{:else}
			{@render children()}
		{/if}
	{:else}
		<span data-slot="table-empty-value" aria-hidden="true">–</span><span
			class="sr-only">{table.words.noValue}</span
		>
	{/if}
</td>

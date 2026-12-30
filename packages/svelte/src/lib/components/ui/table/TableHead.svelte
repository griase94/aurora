<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLThAttributes } from "svelte/elements";
	import type { SortDirection } from "../../../engines/collection/index.js";
	import type { WithElementRef } from "../../../utils.js";
	import type { TableAlign, TablePin, TableWrap } from "./types.js";

	export type TableHeadProps = WithElementRef<
		Omit<HTMLThAttributes, "children" | "align">
	> & {
		/** The column's name: drawn when there are no `children`, and spoken after a sort. */
		label: string;
		/**
		 * The column's key: the sort key, and the name its cells use to
		 * inherit `align`, `numeric`, `wrap` and `pin`.
		 */
		column?: string;
		/** Where the column's content stands; figures stand at the end unless this says otherwise. */
		align?: TableAlign;
		/** Figures: tabular digits on one ruler at the end. */
		numeric?: boolean;
		/** How long text behaves in the column's cells; figures stay on one line, text wraps, unless this says otherwise. */
		wrap?: TableWrap;
		/** Keeps the column in view while the table scrolls sideways: the first column at `start`, the last at `end`. */
		pin?: TablePin;
		/** The head is a sort button for its `column`. */
		sortable?: boolean;
		/** The direction of a first sort by this column; default `asc`. */
		sortFirst?: SortDirection;
		/** The column's width, as a CSS length. */
		width?: string;
		/** Custom content in place of the label text (the label still names the column). */
		children?: Snippet;
		/** Content after the label, outside the sort button: an info mark. */
		trailing?: Snippet;
	};
</script>

<script lang="ts">
	/**
	 * Table.Head: one column head. It declares the column's facts for every
	 * cell of the column and, when sortable, carries the sort button with a
	 * reserved icon slot, so its label never moves between sort states.
	 */
	import ArrowDown from "@lucide/svelte/icons/arrow-down";
	import ArrowUp from "@lucide/svelte/icons/arrow-up";
	import { onDestroy, untrack } from "svelte";
	import { cn } from "../../../utils.js";
	import { useTable } from "./context.js";
	import { pressMark } from "./row-use.js";

	let {
		ref = $bindable(null),
		class: className,
		label,
		column,
		align,
		numeric = false,
		wrap,
		pin,
		sortable = false,
		sortFirst = "asc",
		width,
		children,
		trailing,
		...rest
	}: TableHeadProps = $props();

	const table = useTable();
	const key = $props.id();
	// A column keeps the key it registered under.
	onDestroy(
		table.registerColumn(
			untrack(() => column ?? key),
			() => ({ align, numeric, wrap, pin }),
			() => ref,
		),
	);

	const at = $derived(align ?? (numeric ? "end" : "start"));
	const sorted = $derived(
		sortable && column !== undefined && table.sort?.key === column
			? table.sort.direction
			: undefined,
	);
</script>

<th
	bind:this={ref}
	scope="col"
	data-slot="table-head"
	data-row-cell
	data-align={at}
	data-numeric={numeric ? "" : undefined}
	data-pin={pin}
	data-press={pressMark(rest)}
	aria-sort={sorted === "asc"
		? "ascending"
		: sorted === "desc"
			? "descending"
			: undefined}
	style:inline-size={width}
	class={cn(className)}
	{...rest}
>
	{#if sortable && column !== undefined}
		<button
			type="button"
			data-slot="table-sort"
			data-sorted={sorted ? "" : undefined}
			aria-label={children ? label : undefined}
			onclick={() => table.requestSort(column, label, sortFirst)}
		>
			<span data-slot="table-head-label"
				>{#if children}{@render children()}{:else}{label}{/if}</span
			>
			<span data-slot="table-sort-icon" aria-hidden="true">
				{#if sorted === "desc"}<ArrowDown strokeWidth={2} />{:else}<ArrowUp
						strokeWidth={2}
					/>{/if}
			</span>
		</button>
	{:else}
		<span data-slot="table-head-label"
			>{#if children}{@render children()}{:else}{label}{/if}</span
		>
	{/if}
	{#if trailing}
		<span data-slot="table-head-trailing">{@render trailing()}</span>
	{/if}
</th>

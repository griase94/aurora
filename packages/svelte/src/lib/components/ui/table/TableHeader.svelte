<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type TableHeaderProps = WithElementRef<
		Omit<HTMLAttributes<HTMLTableSectionElement>, "children">
	> & {
		/** One `Table.Row` of `Table.Head` cells. */
		children?: Snippet;
	};
</script>

<script lang="ts">
	/** Table.Header: the column head; it sticks when the table's `stickyHead` is on. */
	import { cn } from "../../../utils.js";

	let {
		ref = $bindable(null),
		class: className,
		children,
		...rest
	}: TableHeaderProps = $props();
</script>

<thead bind:this={ref} data-slot="table-header" class={cn(className)} {...rest}>
	{@render children?.()}
</thead>

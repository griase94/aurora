<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { TableFooterScope } from "./types.js";

	export type TableFooterProps = WithElementRef<
		Omit<HTMLAttributes<HTMLTableSectionElement>, "children">
	> & {
		/**
		 * What the totals sum: `all` matching rows (its row header reads
		 * "Total", the default) or this `page` ("Page total").
		 */
		scope?: TableFooterScope;
		/** The totals rows; a `Table.RowHeader` without children names the scope. */
		children?: Snippet;
	};
</script>

<script lang="ts">
	/** Table.Footer: the totals under a sum line. */
	import { cn } from "../../../utils.js";
	import { setFooterContext } from "./context.js";

	let {
		ref = $bindable(null),
		class: className,
		scope = "all",
		children,
		...rest
	}: TableFooterProps = $props();

	setFooterContext({
		get scope() {
			return scope;
		},
	});
</script>

<tfoot
	bind:this={ref}
	data-slot="table-footer"
	data-scope={scope}
	class={cn(className)}
	{...rest}
>
	{@render children?.()}
</tfoot>

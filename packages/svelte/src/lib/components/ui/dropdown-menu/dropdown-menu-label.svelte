<script lang="ts">
	import { cn, type WithElementRef } from "../../../utils.js";
	import type { HTMLAttributes } from "svelte/elements";

	let {
		ref = $bindable(null),
		class: className,
		inset,
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
		/** Indents the entry so it lines up with entries that have a leading icon. */
		inset?: boolean;
	} = $props();
</script>

<div
	bind:this={ref}
	data-slot="dropdown-menu-label"
	data-inset={inset}
	class={cn("text-meta px-2.5 pt-2 pb-1 font-medium text-ink-500 data-inset:pl-8", className)}
	{...restProps}
>
	{@render children?.()}
</div>

<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import { cn, type WithElementRef } from "../../../utils.js";

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> = $props();
</script>

<!-- Title over description. With a close button only the title keeps clear
     of it (the button is centred on the title's first line), so the
     description runs the full measure. -->
<div
	bind:this={ref}
	data-slot="dialog-header"
	class={cn("flex flex-col gap-1.5", className)}
	{...restProps}
>
	{@render children?.()}
</div>

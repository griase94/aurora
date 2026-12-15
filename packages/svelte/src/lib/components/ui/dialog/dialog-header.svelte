<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type DialogHeaderProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLDivElement>;
</script>

<!--
@component
The title over the description. With a Dialog.Body it stays pinned and draws
a hairline while the body scrolls under it.
-->
<script lang="ts">
	import { cn } from "../../../utils.js";
	import { getDialogContext } from "./context.js";

	let { ref = $bindable(null), class: className, children, ...restProps }: DialogHeaderProps = $props();

	const ctx = getDialogContext();
	$effect(() => {
		if (!ctx || !ref) return;
		ctx.header = ref;
		return () => {
			if (ctx.header === ref) ctx.header = null;
		};
	});
</script>

<!-- Title over description. With a close button only the title keeps clear
     of it (the button is centred on the title's first line), so the
     description runs the full measure. -->
<div bind:this={ref} data-slot="dialog-header" class={cn("flex flex-col gap-1.5", className)} {...restProps}>
	{@render children?.()}
</div>

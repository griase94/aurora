<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type SheetHeaderProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLDivElement>;
</script>

<!--
@component
The title over the description. With a Sheet.Body it stays pinned and draws
a hairline while the body scrolls under it.
-->
<script lang="ts">
	import { cn } from "../../../utils.js";
	import { getDialogContext } from "../dialog/context.js";

	let { ref = $bindable(null), class: className, children, ...restProps }: SheetHeaderProps = $props();

	const ctx = getDialogContext();
	$effect(() => {
		if (!ctx || !ref) return;
		ctx.header = ref;
		return () => {
			if (ctx.header === ref) ctx.header = null;
		};
	});
</script>

<!-- Its padding (the sheet's one inline padding, 24px above, 16px below)
     lives in sheet.css, keyed on the content's presentation. -->
<div bind:this={ref} data-slot="sheet-header" class={cn("flex flex-col gap-1.5", className)} {...restProps}>
	{@render children?.()}
</div>

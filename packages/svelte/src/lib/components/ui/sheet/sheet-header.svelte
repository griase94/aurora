<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { HeadLeadProps } from "../overlay/HeadLead.svelte";

	export type SheetHeaderProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLDivElement> & HeadLeadProps;
</script>

<!--
@component
The title over the description, with an icon tile beside them on request
(`icon`). With a Sheet.Body it stays pinned,
and the body fades towards it or it draws a hairline while the body scrolls
under it (`scrollEdge`).
-->
<script lang="ts">
	import { cn } from "../../../utils.js";
	import HeadLead from "../overlay/HeadLead.svelte";
	import { getDialogContext } from "../dialog/context.js";

	let { ref = $bindable(null), class: className, icon, tone, leading, children, ...restProps }: SheetHeaderProps = $props();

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
<div
	bind:this={ref}
	data-slot="sheet-header"
	class={cn(icon || leading ? "flex flex-wrap content-start gap-x-3 gap-y-2" : "flex flex-col gap-1.5", className)}
	{...restProps}
>
	<HeadLead {icon} {tone} {leading} {children} />
</div>

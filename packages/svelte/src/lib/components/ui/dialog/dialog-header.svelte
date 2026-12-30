<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { HeadLeadProps } from "../overlay/head-lead.js";

	export type DialogHeaderProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLDivElement> & HeadLeadProps;
</script>

<!--
@component
The title over the description, with an icon tile beside them on request
(`icon`). With a Dialog.Body it stays pinned,
and the body fades towards it or it draws a hairline while the body scrolls
under it (`scrollEdge`).
-->
<script lang="ts">
	import { cn } from "../../../utils.js";
	import HeadLead from "../overlay/HeadLead.svelte";
	import { getDialogContext } from "./context.js";

	let { ref = $bindable(null), class: className, icon, tone, leading, children, ...restProps }: DialogHeaderProps = $props();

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
<div
	bind:this={ref}
	data-slot="dialog-header"
	class={cn("dialog-header", icon || leading ? "flex flex-wrap content-start gap-x-3 gap-y-2" : "flex flex-col gap-1.5", className)}
	{...restProps}
>
	<HeadLead {icon} {tone} {leading} {children} />
</div>

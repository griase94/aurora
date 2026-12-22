<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type PopoverFooterProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLDivElement>;
</script>

<!--
@component
The actions in reading order: Cancel first, the act last. Anchored they
stand in one row at the inline end; in the sheet they stack full width, 44px
tall, the act nearest the thumb.
-->
<script lang="ts">
	import { cn } from "../../../utils.js";
	import { countPart } from "./parts.svelte.js";
	import { getPopoverSheetParts } from "./context.js";

	let { ref = $bindable(null), class: className, children, ...restProps }: PopoverFooterProps = $props();

	const Sheet = getPopoverSheetParts();
	countPart("footer");
</script>

{#if Sheet}
	<Sheet.Footer bind:ref class={className} {...restProps}>{@render children?.()}</Sheet.Footer>
{:else}
	<div
		bind:this={ref}
		data-slot="popover-footer"
		class={cn("flex flex-wrap-reverse items-center justify-end gap-2", className)}
		{...restProps}
	>
		{@render children?.()}
	</div>
{/if}

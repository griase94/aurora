<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type PopoverHeaderProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLDivElement>;
</script>

<!--
@component
The title over the description. With a Popover.Body it stays pinned while
the body scrolls. In the sheet it is the Sheet's header.
-->
<script lang="ts">
	import { cn } from "../../../utils.js";
	import { countPart } from "./parts.svelte.js";
	import { getPopoverSheetParts } from "./context.js";

	let { ref = $bindable(null), class: className, children, ...restProps }: PopoverHeaderProps = $props();

	const Sheet = getPopoverSheetParts();
	countPart("header");
</script>

<!-- Docked it is the Sheet's own part, `data-slot="sheet-header"` included: the
     Sheet's layout is keyed on that name. -->
{#if !Sheet}
	<div bind:this={ref} data-slot="popover-header" class={cn("flex flex-col gap-1", className)} {...restProps}>
		{@render children?.()}
	</div>
{:else}
	<Sheet.Header bind:ref class={className} {...restProps}>{@render children?.()}</Sheet.Header>
{/if}

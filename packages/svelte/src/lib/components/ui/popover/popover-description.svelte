<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type PopoverDescriptionProps = WithElementRef<HTMLAttributes<HTMLParagraphElement>, HTMLElement>;
</script>

<!--
@component
What the popover is about: the content's `aria-describedby` points at it.
-->
<script lang="ts">
	import { cn } from "../../../utils.js";
	import { countPart } from "./parts.svelte.js";
	import { getPopoverSheetParts, getPopoverSurface } from "./context.js";

	let {
		ref = $bindable(null),
		class: className,
		id: ownId,
		children,
		...restProps
	}: PopoverDescriptionProps = $props();

	const Sheet = getPopoverSheetParts();
	const surface = getPopoverSurface();
	const id = $derived(ownId ?? surface?.descriptionId);
	countPart("description", () => id);
</script>

{#if Sheet}
	<Sheet.Description bind:ref data-slot="popover-description" {id} class={className} {...restProps}>{@render children?.()}</Sheet.Description>
{:else}
	<p
		bind:this={ref}
		{id}
		data-slot="popover-description"
		class={cn("text-body text-ink-700 text-pretty [overflow-wrap:break-word]", className)}
		{...restProps}
	>
		{@render children?.()}
	</p>
{/if}

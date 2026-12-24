<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { HeadingLevel, WithElementRef } from "../../../utils.js";

	export type PopoverTitleProps = WithElementRef<HTMLAttributes<HTMLHeadingElement>, HTMLElement> & {
		/** Heading level; default 2. */
		level?: HeadingLevel;
	};
</script>

<!--
@component
The popover's name: the content's `aria-labelledby` points at it.
-->
<script lang="ts">
	import { cn } from "../../../utils.js";
	import { countPart } from "./parts.svelte.js";
	import { getPopoverSheetParts, getPopoverSurface } from "./context.js";

	let {
		ref = $bindable(null),
		class: className,
		level = 2,
		id: ownId,
		children,
		...restProps
	}: PopoverTitleProps = $props();

	const Sheet = getPopoverSheetParts();
	const surface = getPopoverSurface();
	const id = $derived(ownId ?? surface?.titleId);
	countPart("title", () => id);
</script>

<!-- Docked it is the Sheet's own part, `data-slot="sheet-title"` included: the
     Sheet's layout is keyed on that name. -->
{#if !Sheet}
	<svelte:element
		this={`h${level}`}
		bind:this={ref}
		{id}
		data-slot="popover-title"
		class={cn(
			"text-body font-semibold text-ink-900 text-balance [overflow-wrap:break-word] hyphens-auto [hyphenate-limit-chars:10_4_4] focus-visible:outline-hidden",
			className
		)}
		{...restProps}
	>
		{@render children?.()}
	</svelte:element>
{:else}
	<Sheet.Title bind:ref {level} {id} class={className} {...restProps}>{@render children?.()}</Sheet.Title>
{/if}

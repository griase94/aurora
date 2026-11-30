<script lang="ts">
	import { Popover as PopoverPrimitive } from "bits-ui";
	import PopoverPortal from "./popover-portal.svelte";
	import type { ComponentProps } from "svelte";
	import { cn, type WithoutChildrenOrChild } from "../../../utils.js";
	import { OVERLAY_ANCHORED } from "../overlay-motion/index.js";

	let {
		ref = $bindable(null),
		class: className,
		sideOffset = 4,
		align = "start",
		// 8px clear of the viewport edge by default (popovers once ended
		// flush with, or past, the page gutter). A caller may pass more.
		collisionPadding = 8,
		portalProps,
		...restProps
	}: PopoverPrimitive.ContentProps & {
		portalProps?: WithoutChildrenOrChild<ComponentProps<typeof PopoverPortal>>;
	} = $props();
</script>

<PopoverPortal {...portalProps}>
	<PopoverPrimitive.Content
		bind:ref
		data-slot="popover-content"
		{sideOffset}
		{align}
		{collisionPadding}
		class={cn(
			// Fades and scales out of its trigger (--elev-3, the menu level); the
			// nested radius role reads this surface's corner and padding.
			// The transparent border is the edge forced colours paints (the
			// shadow is dropped there); the nested inset counts it.
			OVERLAY_ANCHORED,
			"origin-(--bits-popover-content-transform-origin) bg-popover text-popover-foreground z-50 w-72 max-w-[calc(100vw-2rem)] rounded-surface border border-transparent p-4 shadow-elev-3 focus-visible:outline-hidden [--nest-outer:var(--radius-surface)] [--nest-pad:calc(1rem+1px)]",
			className
		)}
		{...restProps}
	/>
</PopoverPortal>

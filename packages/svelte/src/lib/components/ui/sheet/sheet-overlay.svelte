<script lang="ts">
	import { Dialog as SheetPrimitive } from "bits-ui";
	import { cn } from "../../../utils.js";
	import { OVERLAY_SCRIM, OVERLAY_SCRIM_MOTION } from "../overlay-motion/index.js";

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: SheetPrimitive.OverlayProps = $props();
</script>

<SheetPrimitive.Overlay
	bind:ref
	data-slot="sheet-overlay"
	class={cn(
		OVERLAY_SCRIM_MOTION,
		OVERLAY_SCRIM,
		"supports-backdrop-filter:backdrop-blur-xs fixed inset-0 z-50",
		className
	)}
	{...restProps}
/>

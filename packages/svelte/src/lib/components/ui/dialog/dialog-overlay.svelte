<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { cn } from "../../../utils.js";
	import { OVERLAY_SCRIM, OVERLAY_SCRIM_MOTION } from "../overlay-motion/index.js";

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: DialogPrimitive.OverlayProps = $props();
</script>

<DialogPrimitive.Overlay
	bind:ref
	data-slot="dialog-overlay"
	class={cn(
		OVERLAY_SCRIM_MOTION,
		OVERLAY_SCRIM,
		"supports-backdrop-filter:backdrop-blur-xs fixed inset-0 isolate z-50",
		className
	)}
	{...restProps}
/>

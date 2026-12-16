<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	/** The scrim's element props. */
	export type SheetOverlayProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLElement>;
</script>

<!--
@component
The scrim behind the sheet. Sheet.Content renders it; a nested modal's scrim
is transparent, so one scrim shows.
-->
<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { cn } from "../../../utils.js";
	import { OVERLAY_SCRIM_MOTION } from "../overlay-motion/index.js";

	let { ref = $bindable(null), class: className, ...restProps }: SheetOverlayProps = $props();
</script>

<DialogPrimitive.Overlay
	bind:ref
	data-slot="sheet-overlay"
	data-overlay-scrim=""
	class={cn(OVERLAY_SCRIM_MOTION, "fixed inset-0 isolate", className)}
	{...restProps as Omit<DialogPrimitive.OverlayProps, "ref" | "class">}
/>

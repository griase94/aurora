<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type DialogOverlayProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLElement>;
</script>

<!--
@component
The scrim behind the dialog. Dialog.Content renders it; a nested dialog's
scrim is transparent, so one scrim shows.
-->
<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { cn } from "../../../utils.js";
	import { OVERLAY_SCRIM_MOTION } from "../overlay-motion/index.js";

	let { ref = $bindable(null), class: className, ...restProps }: DialogOverlayProps = $props();
</script>

<DialogPrimitive.Overlay
	bind:ref
	data-slot="dialog-overlay"
	data-overlay-scrim=""
	class={cn(OVERLAY_SCRIM_MOTION, "fixed inset-0 isolate", className)}
	{...restProps as Omit<DialogPrimitive.OverlayProps, "ref" | "class">}
/>

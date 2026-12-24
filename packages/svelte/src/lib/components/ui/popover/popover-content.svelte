<!--
@component
The popover's surface: small and anchored under a mouse, the kit's bottom
sheet under a finger on a small screen (`presentation`). Its code loads once
the page runs, so a page pays for it after its start.
-->
<script lang="ts">
	import { tick } from "svelte";
	import { warnOnce } from "../dialog/context.js";
	import { getPopoverContext } from "./context.js";
	import { loadPopoverSurface, popoverSurface } from "./load-surface.svelte.js";
	import type { PopoverContentProps } from "./types.js";

	let { ref = $bindable(null), ...props }: PopoverContentProps = $props();

	const ctx = getPopoverContext();
	const Surface = $derived(popoverSurface.current);

	// Asked for at once, so that it is there before the first press; after a
	// failure again at each opening. The Root holds a press that comes earlier.
	let failed = false;
	$effect(() => {
		if (Surface || (!ctx.open && failed)) return;
		let gone = false;
		void loadPopoverSurface().then((ok) => {
			failed = !ok;
			if (ok || gone || !ctx.open) return;
			warnOnce("Aurora: a popover could not load its surface, so it closed again.");
			ctx.setOpen(false);
		});
		return () => {
			gone = true;
		};
	});
	// Its portal mounts in an effect, so the Root may open it a tick later.
	$effect(() => {
		if (Surface && !ctx.arrived) void tick().then(() => (ctx.arrived = true));
	});
</script>

{#if Surface}
	<Surface bind:ref data-slot="popover-content" {...props} />
{/if}

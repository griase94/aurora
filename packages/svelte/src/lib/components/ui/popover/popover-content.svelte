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
	// With the page, not with the surface: Vite never asks again for a stylesheet that failed.
	import "../overlay/overlay.css";
	import "./popover.css";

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

	const elementOf = (anchor: unknown) =>
		typeof anchor === "string" ? document.querySelector(anchor) : anchor instanceof Element ? anchor : null;

	// Closed again before it was drawn: nothing else says that it has left.
	let waited = false;
	$effect(() => {
		if (Surface || ctx.open) waited = !Surface;
		else if (waited) {
			waited = false;
			void tick().then(() => ctx.complete(false));
		}
	});

	// Who goes on to something else while it is on its way does not want it any
	// more: it would open over what they do now, and take the focus from it.
	$effect(() => {
		if (Surface || !ctx.open) return;
		const cancel = () => ctx.setOpen(false);
		const closes = () => (props.interactOutsideBehavior ?? "close").endsWith("close");
		const pressed = (e: PointerEvent) => {
			// A caller's own button opens and closes it like a trigger.
			const own = [ctx.trigger, elementOf(props.anchor ?? props.customAnchor)];
			if (closes() && !own.some((el) => el?.contains(e.target as Node))) cancel();
		};
		const key = (e: KeyboardEvent) => {
			if (e.key === "Tab" && closes()) cancel();
			if (e.key !== "Escape" || props.escapeKeydownBehavior === "ignore") return;
			// The key was for this one, not for the dialog around it.
			e.preventDefault();
			e.stopPropagation();
			cancel();
		};
		document.addEventListener("pointerdown", pressed, true);
		document.addEventListener("keydown", key, true);
		return () => {
			document.removeEventListener("pointerdown", pressed, true);
			document.removeEventListener("keydown", key, true);
		};
	});
</script>

{#if Surface}
	<Surface bind:ref data-slot="popover-content" {...props} />
{/if}

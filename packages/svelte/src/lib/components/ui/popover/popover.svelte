<script lang="ts" module>
	import type { Snippet } from "svelte";

	export type PopoverProps = {
		/** Open state; bindable. */
		open?: boolean;
		/** Called when the popover opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Called after the enter or exit transition has finished. */
		onOpenChangeComplete?: (open: boolean) => void;
		/** The trigger and the content. */
		children?: Snippet;
	};
</script>

<!--
@component
The root of a popover. Renders no element: it owns the one open state its
Trigger and Content share, whichever surface the Content resolves to.
-->
<script lang="ts">
	import { Popover as PopoverPrimitive } from "bits-ui";
	import { BROWSER } from "esm-env";
	import { setPopoverContext, type PopoverContext, type PopoverEngine } from "./context.js";
	import { popoverSurface } from "./load-surface.svelte.js";

	let {
		open = $bindable(false),
		onOpenChange,
		onOpenChangeComplete,
		children,
	}: PopoverProps = $props();

	let trigger = $state<HTMLElement | null>(null);
	let engine = $state<PopoverEngine>("anchored");
	let sheetId = $state<string | undefined>(undefined);
	let arrived = $state(!BROWSER || popoverSurface.current !== null);

	const ctx: PopoverContext = {
		get open() {
			return open;
		},
		setOpen(next) {
			if (open === next) return;
			open = next;
			onOpenChange?.(next);
		},
		complete(next) {
			onOpenChangeComplete?.(next);
		},
		get trigger() {
			return trigger;
		},
		set trigger(el) {
			trigger = el;
		},
		get engine() {
			return engine;
		},
		set engine(next) {
			engine = next;
		},
		get sheetId() {
			return sheetId;
		},
		set sheetId(id) {
			sheetId = id;
		},
		get arrived() {
			return arrived;
		},
		set arrived(is) {
			arrived = is;
		},
	};
	setPopoverContext(ctx);

	/**
	 * bits-ui hears of an opening once the surface is mounted, and then runs it
	 * as any other: focus moves in, the motion runs, its end is reported. Not a
	 * derived: bits-ui reads `open` once more after an unmount.
	 */
	const waits = () => open && !arrived;
</script>

<!-- bits-ui times the anchored surface only; the Sheet reports its own. -->
<PopoverPrimitive.Root
	bind:open={
		() => open && !waits(),
		// While it waits bits-ui takes the second press for an opening one.
		(next) => ctx.setOpen(waits() ? false : next)
	}
	onOpenChangeComplete={(next) => {
		if (engine === "anchored") onOpenChangeComplete?.(next);
	}}
>
	{@render children?.()}
</PopoverPrimitive.Root>

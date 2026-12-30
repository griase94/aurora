<script lang="ts" module>
	import type { Snippet } from "svelte";

	export type SheetProps = {
		/** Open state; bindable. */
		open?: boolean;
		/** Called when the sheet opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Called after the enter or exit transition has finished. */
		onOpenChangeComplete?: (open: boolean) => void;
		/** The trigger and the content. */
		children: Snippet;
	};
</script>

<!--
@component
The root of a sheet: a modal surface that comes from one edge of the screen.
Renders no element: it holds the open state for its Trigger and Content.
-->
<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { setDialogContext, type DialogContext } from "../dialog/context.js";
	import { createCompletion } from "../overlay/arrival.svelte.js";
	import { claimSheetPreset } from "./preset.js";

	let {
		open = $bindable(false),
		onOpenChange,
		onOpenChangeComplete,
		children,
	}: SheetProps = $props();

	let trigger = $state<HTMLElement | null>(null);
	let body = $state<HTMLElement | null>(null);
	let header = $state<HTMLElement | null>(null);

	// The sheet's parts speak the dialog's internal context: one dismissal
	// funnel, one trigger and body registry for the whole modal family.
	const complete = createCompletion(() => open, (next) => onOpenChangeComplete?.(next));
	const departed = (next: boolean) => {
		if (!next) complete(false);
	};
	const ctx: DialogContext = {
		get open() {
			return open;
		},
		alert: false,
		setOpen(next) {
			if (open === next) return;
			open = next;
			onOpenChange?.(next);
		},
		complete,
		get trigger() {
			return trigger;
		},
		set trigger(el) {
			trigger = el;
		},
		opener: null,
		get body() {
			return body;
		},
		set body(el) {
			body = el;
		},
		get header() {
			return header;
		},
		set header(el) {
			header = el;
		},
		attempt: () => true,
	};
	setDialogContext(ctx);
	claimSheetPreset();
</script>

<DialogPrimitive.Root bind:open {onOpenChange} onOpenChangeComplete={departed}>
	{@render children()}
</DialogPrimitive.Root>

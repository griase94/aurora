<script lang="ts" module>
	import type { Snippet } from "svelte";

	export type DialogProps = {
		/** Open state; bindable (C-OPEN-1). A function binding keeps it open (a form with unsaved changes). */
		open?: boolean;
		/** Called when the dialog opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Called after the enter or exit transition has finished. */
		onOpenChangeComplete?: (open: boolean) => void;
		/**
		 * Alert-dialog semantics: `role="alertdialog"`, no dismissal by a press
		 * outside, and initial focus on the element marked `data-dialog-cancel`.
		 * Default `false`.
		 */
		alert?: boolean;
		/** The trigger and the content. */
		children: Snippet;
	};
</script>

<!--
@component
The root of a modal dialog. Renders no element: it holds the open state for
its Trigger and Content. A dialog opened from inside another dialog's Content
nests in it (one scrim, the parent steps back).
-->
<script lang="ts">
	import { AlertDialog as AlertDialogPrimitive, Dialog as DialogPrimitive } from "bits-ui";
	import { createCompletion } from "../overlay/arrival.svelte.js";
	import { setDialogContext, type DialogContext } from "./context.js";

	let {
		open = $bindable(false),
		onOpenChange,
		onOpenChangeComplete,
		alert = false,
		children,
	}: DialogProps = $props();

	let trigger = $state<HTMLElement | null>(null);
	let body = $state<HTMLElement | null>(null);
	let header = $state<HTMLElement | null>(null);

	const complete = createCompletion(() => open, (next) => onOpenChangeComplete?.(next));
	const departed = (next: boolean) => {
		if (!next) complete(false);
	};
	const ctx: DialogContext = {
		get open() {
			return open;
		},
		get alert() {
			return alert;
		},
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
</script>

{#if alert}
	<AlertDialogPrimitive.Root bind:open {onOpenChange} onOpenChangeComplete={departed}>
		{@render children()}
	</AlertDialogPrimitive.Root>
{:else}
	<DialogPrimitive.Root bind:open {onOpenChange} onOpenChangeComplete={departed}>
		{@render children()}
	</DialogPrimitive.Root>
{/if}

<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { OverlayMessages } from "../close-button/messages.js";

	export { DOCKED_CANCEL } from "./docked-cancel.js";

	export type DialogFooterProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLDivElement> & {
		/** Adds a secondary Close button labelled from the messages; default `false`. */
		showCloseButton?: boolean;
		/**
		 * Give every footer button the same width instead of sizing each to its
		 * label, for two peer acts without a Cancel. Cancel plus one act never
		 * takes it. Docked footers stack full width anyway. Default `false`.
		 */
		equal?: boolean;
		/** Overrides of this instance's words (the overlay family). */
		messages?: Partial<OverlayMessages>;
	};
</script>

<!--
@component
The dialog's actions in reading order: Cancel first, the act last.
-->
<script lang="ts">
	import { closeWordOf } from "../close-button/messages.js";
	import { commonMessages } from "../_shared/common-messages.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { cn } from "../../../utils.js";
	import { Button, BUTTON_FIT_CONTAINER } from "../button/index.js";
	import { scrollEdge } from "../sticky-action-bar/edges.js";
	import DialogClose from "./dialog-close.svelte";
	import { getDialogContext } from "./context.js";

	let {
		ref = $bindable(null),
		class: className,
		children,
		showCloseButton = false,
		equal = false,
		messages: ownMessages,
		...restProps
	}: DialogFooterProps = $props();
	const aurora = useAurora();
	const common = useMessages(commonMessages);
	const closeWord = $derived(closeWordOf(ownMessages, aurora.messages, common));
	const ctx = getDialogContext();

	// The footer's height on the surface (`--_dialog-footer-h`): the Body's
	// scroll padding, so a field that takes focus scrolls clear of it.
	$effect(() => {
		const el = ref;
		const surface = el?.closest<HTMLElement>('[data-slot="dialog-content"]');
		if (!el || !surface || typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(() => {
			surface.style.setProperty("--_dialog-footer-h", `${Math.round(el.getBoundingClientRect().height)}px`);
		});
		ro.observe(el);
		return () => {
			ro.disconnect();
			surface.style.removeProperty("--_dialog-footer-h");
		};
	});
</script>

<!-- Docked (and fullscreen): stacked full width, the act at the bottom,
     nearest the thumb, Cancel on a faint neutral well. Centred: one row,
     end-aligned; when the labels no longer fit side by side the act wraps
     onto its own line ABOVE the rest (wrap-reverse). The layout lives in
     dialog.css, keyed on the content's data-presentation. The footer sticks
     to the dialog's bottom edge while content scrolls and draws its hairline
     only while content continues under it. -->
<div
	bind:this={ref}
	data-slot="dialog-footer"
	data-equal={equal ? "" : undefined}
	use:scrollEdge={ctx?.body ?? undefined}
	class={cn(
		// Edge to edge inside the dialog's padding (--dialog-pad, 0 elsewhere).
		// Its ground is the dialog's: bg-popover plus the same --elev-4 lift.
		// No border: the scroll hairline is a 1px inset shadow layer that is
		// transparent at rest. The footer covers the dialog's own edge where
		// it reaches it, so it repeats that hairline on its sides and bottom
		// (--dialog-footer-edge, set by Dialog.Content only).
		"sticky bottom-0 z-10 -mx-[var(--dialog-pad,0px)] flex gap-2 bg-popover",
		// Short viewport: it stands at the end of the content, never pinned.
		"in-[[data-slot=dialog-content][data-short]]:static",
		"[box-shadow:inset_0_1px_0_transparent,var(--dialog-footer-edge,0_0_transparent),var(--elev-4-surface)] data-scrolled:[box-shadow:inset_0_1px_0_var(--hairline),var(--dialog-footer-edge,0_0_transparent),var(--elev-4-surface)]",
		"px-[var(--dialog-pad,0px)] pt-3 pb-[max(var(--dialog-pad,0px),env(safe-area-inset-bottom))]",
		"transition-[box-shadow] duration-(--dur-fast) ease-out",
		// With the iOS keyboard open the bottom inset belongs to the keyboard.
		"in-data-keyboard:pb-(--dialog-pad)",
		// The footer sets its buttons' width (stacked full width, or a row of
		// real bases), so an overlong word may break inside a button.
		BUTTON_FIT_CONTAINER,
		className
	)}
	{...restProps}
>
	{@render children?.()}
	{#if showCloseButton}
		<DialogClose>
			{#snippet child({ props })}
				<Button variant="secondary" size="cta" {...props}>{closeWord}</Button>
			{/snippet}
		</DialogClose>
	{/if}
</div>

<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { OverlayMessages } from "../close-button/messages.js";
	import type { OverlayActions } from "../overlay/footer-looks.js";

	export { DOCKED_CANCEL } from "./docked-cancel.js";

	export type DialogFooterProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLDivElement> & {
		/** Adds a secondary Close button labelled from the messages; default `false`. */
		showCloseButton?: boolean;
		/**
		 * Give every footer button the same width instead of sizing each to its
		 * label, for two peer acts without a Cancel. Cancel plus one act never
		 * takes it. Default `false`.
		 */
		equal?: boolean;
		/**
		 * How the actions stand where the dialog is docked or fullscreen: `inline` side by side in one
		 * row, which breaks where the words do not fit, the act last; `stacked` each on a line of its
		 * own, the act at the bottom. Default: the app's `overlayActions`, else `inline`.
		 */
		layout?: OverlayActions;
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
	import { OVERLAY_ACTIONS } from "../overlay/footer-looks.js";
	import { stackedActions } from "../overlay/stacked-actions.js";
	import DialogClose from "./dialog-close.svelte";
	import { getDialogContext } from "./context.js";

	let {
		ref = $bindable(null),
		class: className,
		children,
		showCloseButton = false,
		equal = false,
		layout,
		messages: ownMessages,
		...restProps
	}: DialogFooterProps = $props();
	const aurora = useAurora();
	const common = useMessages(commonMessages);
	const closeWord = $derived(closeWordOf(ownMessages, aurora.messages, common));
	const ctx = getDialogContext();
</script>

<!-- One row: end-aligned where the dialog is centred, filled from edge to
     edge where it is docked or fullscreen, Cancel on a faint neutral well.
     When the labels no longer fit side by side the act wraps onto its own
     line under the rest and they fill their lines (stackedActions).
     `stacked` gives each its own line on a phone from the start. The layout
     lives in overlay.css and dialog.css, keyed on the content's
     data-presentation. The footer sticks to the dialog's bottom edge while
     content scrolls, and only while content continues under it the content
     fades towards it or it draws a hairline (`scrollEdge`). -->
<div
	bind:this={ref}
	data-slot="dialog-footer"
	data-equal={equal ? "" : undefined}
	data-layout={layout ?? aurora.overlayActions ?? OVERLAY_ACTIONS}
	use:scrollEdge={ctx?.body ?? undefined}
	{@attach stackedActions}
	class={cn(
		// Edge to edge inside the dialog's padding (--dialog-pad, 0 elsewhere).
		// Its ground is the dialog's: bg-popover plus the same --elev-4 lift.
		// No border: the scroll hairline is a 1px inset shadow layer that is
		// transparent at rest. The footer covers the dialog's own edge where
		// it reaches it, so it repeats that hairline on its sides and bottom
		// (--dialog-footer-edge, set by Dialog.Content only).
		"sticky bottom-0 z-10 -mx-[var(--dialog-pad,0px)] flex gap-2 bg-popover pinned-fade-above before:inset-x-px",
		// Short viewport: it stands at the end of the content, never pinned.
		"in-[[data-slot=dialog-content][data-short]]:static",
		"[box-shadow:inset_0_1px_0_transparent,var(--dialog-footer-edge,0_0_transparent),var(--elev-4-surface)] data-scrolled:[box-shadow:inset_0_1px_0_var(--_scroll-line,var(--hairline)),var(--dialog-footer-edge,0_0_transparent),var(--elev-4-surface)]",
		"px-[var(--dialog-pad,0px)] pt-3 pb-[max(var(--dialog-pad,0px),env(safe-area-inset-bottom))]",
		"transition-[box-shadow] duration-(--dur-fast) ease-out",
		// With the iOS keyboard open the bottom inset belongs to the keyboard.
		"in-data-keyboard:pb-(--dialog-pad)",
		// The footer sets its buttons' width (a line each, or a row of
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
				<Button variant="secondary" class="px-5" {...props}>{closeWord}</Button>
			{/snippet}
		</DialogClose>
	{/if}
</div>

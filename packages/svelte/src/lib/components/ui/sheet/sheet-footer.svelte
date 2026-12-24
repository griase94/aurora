<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { OverlayMessages } from "../close-button/messages.js";
	import type { OverlayActions } from "../overlay/footer-looks.js";

	export type SheetFooterProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLDivElement> & {
		/** Adds a secondary Close button labelled from the messages; default `false`. */
		showCloseButton?: boolean;
		/**
		 * Give every footer button the same width instead of sizing each to its
		 * label, for two peer acts without a Cancel. Default `false`.
		 */
		equal?: boolean;
		/**
		 * How the actions stand where the sheet is docked: `inline` side by side in one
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
The sheet's actions in reading order: Cancel first, the act last.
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
	import SheetClose from "./sheet-close.svelte";
	import { getDialogContext } from "../dialog/context.js";

	let {
		ref = $bindable(null),
		class: className,
		children,
		showCloseButton = false,
		equal = false,
		layout,
		messages: ownMessages,
		...restProps
	}: SheetFooterProps = $props();
	const aurora = useAurora();
	const common = useMessages(commonMessages);
	const closeWord = $derived(closeWordOf(ownMessages, aurora.messages, common));
	const ctx = getDialogContext();
</script>

<!-- The Dialog footer's grammar: one row, end-aligned, and docked (a compact
     box) filled from edge to edge, Cancel on a faint neutral well; when the
     labels no longer fit the act wraps onto its own line under the rest and
     they fill their lines (stackedActions). `stacked` gives each its own line
     from the start where the sheet is docked. The layout lives in overlay.css
     and sheet.css, keyed on the content's data-presentation. It sticks to the
     sheet's bottom edge while content scrolls, and only while content
     continues under it the content fades towards it or it draws a hairline
     (`scrollEdge`); in a short window it stands at the end of the content. -->
<div
	bind:this={ref}
	data-slot="sheet-footer"
	data-equal={equal ? "" : undefined}
	data-layout={layout ?? aurora.overlayActions ?? OVERLAY_ACTIONS}
	use:scrollEdge={ctx?.body ?? undefined}
	{@attach stackedActions}
	class={cn(
		// No border: the scroll hairline is an inset shadow layer, transparent
		// at rest; the footer repeats the sheet's hairline edge it covers
		// (--sheet-footer-edge, set by Sheet.Content).
		"sticky bottom-0 z-10 mt-auto flex gap-2 bg-popover pinned-fade-above before:inset-x-px",
		"[box-shadow:inset_0_1px_0_transparent,var(--sheet-footer-edge,0_0_transparent),var(--elev-4-surface)] data-scrolled:[box-shadow:inset_0_1px_0_var(--_scroll-line,var(--hairline)),var(--sheet-footer-edge,0_0_transparent),var(--elev-4-surface)]",
		"transition-[box-shadow] duration-(--dur-fast) ease-out",
		"in-[[data-slot=sheet-content][data-short]]:static",
		BUTTON_FIT_CONTAINER,
		className
	)}
	{...restProps}
>
	{@render children?.()}
	{#if showCloseButton}
		<SheetClose>
			{#snippet child({ props })}
				<Button variant="secondary" class="px-5" {...props}>{closeWord}</Button>
			{/snippet}
		</SheetClose>
	{/if}
</div>

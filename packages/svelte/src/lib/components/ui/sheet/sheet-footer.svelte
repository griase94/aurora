<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { OverlayMessages } from "../close-button/messages.js";

	export type SheetFooterProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLDivElement> & {
		/** Adds a secondary Close button labelled from the messages; default `false`. */
		showCloseButton?: boolean;
		/**
		 * Give every footer button the same width instead of sizing each to its
		 * label, for two peer acts without a Cancel. Stacked footers span the
		 * full width anyway. Default `false`.
		 */
		equal?: boolean;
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
	import { stackedActions } from "../overlay/stacked-actions.js";
	import SheetClose from "./sheet-close.svelte";
	import { getDialogContext } from "../dialog/context.js";

	let {
		ref = $bindable(null),
		class: className,
		children,
		showCloseButton = false,
		equal = false,
		messages: ownMessages,
		...restProps
	}: SheetFooterProps = $props();
	const aurora = useAurora();
	const common = useMessages(commonMessages);
	const closeWord = $derived(closeWordOf(ownMessages, aurora.messages, common));
	const ctx = getDialogContext();
</script>

<!-- The Dialog footer's grammar. Docked (a compact box): stacked full width,
     the act at the bottom, nearest the thumb, Cancel on a faint neutral
     well. Otherwise one row, end-aligned; when the labels no longer fit the
     act wraps onto its own line under the rest and they fill their lines
     (stackedActions). The layout lives in sheet.css, keyed on the content's
     data-presentation. It sticks to the sheet's bottom edge while content
     scrolls and draws its hairline only while content continues under it; in
     a short window it stands at the end of the content. -->
<div
	bind:this={ref}
	data-slot="sheet-footer"
	data-equal={equal ? "" : undefined}
	use:scrollEdge={ctx?.body ?? undefined}
	{@attach stackedActions}
	class={cn(
		// No border: the scroll hairline is an inset shadow layer, transparent
		// at rest; the footer repeats the sheet's hairline edge it covers
		// (--sheet-footer-edge, set by Sheet.Content).
		"sticky bottom-0 z-10 mt-auto flex gap-2 bg-popover",
		"[box-shadow:inset_0_1px_0_transparent,var(--sheet-footer-edge,0_0_transparent),var(--elev-4-surface)] data-scrolled:[box-shadow:inset_0_1px_0_var(--hairline),var(--sheet-footer-edge,0_0_transparent),var(--elev-4-surface)]",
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

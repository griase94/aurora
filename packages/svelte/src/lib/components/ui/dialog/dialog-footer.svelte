<script lang="ts" module>
	/**
	 * How „Abbrechen“ (a ghost button) rests in a footer docked on a phone,
	 * where it spans the full width above the act: on a faint muted ground,
	 * so the 44px target shows its bounds instead of reading as a centred
	 * label. From `sm` it is the plain ghost again. One place for this choice
	 * (Dialog and Sheet footers both read it).
	 */
	export const DOCKED_CANCEL = "max-sm:[&>[data-button-size][data-variant=ghost]]:bg-muted";
</script>

<script lang="ts">
	import type { OverlayMessages } from "../close-button/messages.js";
	import { overlayMessages } from "../close-button/messages.js";
	import { useMessages } from "../_shared/aurora-context.js";
	import { cn, type WithElementRef } from "../../../utils.js";
	import type { HTMLAttributes } from "svelte/elements";
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { Button, BUTTON_FIT_CONTAINER } from "../button/index.js";
	import { scrollEdge } from "../sticky-action-bar/edges.js";

	let {
		ref = $bindable(null),
		class: className,
		children,
		showCloseButton = false,
		equal = false,
		messages: ownMessages,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
		/** Adds a secondary „Schließen“ button to the footer (default `false`). */
		showCloseButton?: boolean;
		/**
		 * Give every footer button the same width instead of sizing each to its
		 * label, for two PEER acts with no Abbrechen („Freigeben“ | „Ablehnen“):
		 * there unequal widths would read as a recommendation. Abbrechen plus
		 * one act (every confirm included) never takes it: that footer is
		 * right-aligned, each button its own width, the act last. Phones stack
		 * them full width anyway.
		 */
		equal?: boolean;
		/** Overrides of this instance's words (the overlay family). */
		messages?: Partial<OverlayMessages>;
	} = $props();
	const t = useMessages(overlayMessages, () => ownMessages);
</script>

<!-- The actions, in reading order (Abbrechen first, the act last).
     Phone: stacked full width, the act at the bottom, nearest the thumb.
     From `sm`: one row, right-aligned, the act on the right; when the labels
     no longer fit side by side the act wraps onto its own line ABOVE the rest
     (wrap-reverse), so it never ends up under „Abbrechen“.
     The footer sticks to the dialog's bottom edge while the body scrolls and
     draws its hairline only while content continues under it. -->
<div
	bind:this={ref}
	data-slot="dialog-footer"
	use:scrollEdge
	class={cn(
		// Edge to edge inside the dialog's padding (--dialog-pad, 0 elsewhere).
		// Its ground is the dialog's: bg-popover plus the same --elev-4 lift.
		// No border: the scroll hairline is a 1px inset shadow layer that is
		// transparent at rest, so nothing draws a line until content runs
		// under the footer (a transparent border showed the unlifted ground in
		// Dark and became a permanent line in forced colours). The footer
		// covers the dialog's own edge where it reaches it, so it repeats
		// that hairline on its sides and bottom (--dialog-footer-edge, set by
		// Dialog.Content only: a footer inside a padded sheet draws no box)
		// and takes the dialog's bottom corners from `sm`.
		"sticky bottom-0 z-10 -mx-[var(--dialog-pad,0px)] flex flex-col gap-2 bg-popover sm:in-data-[slot=dialog-content]:rounded-b-(--overlay-radius)",
		"[box-shadow:inset_0_1px_0_transparent,var(--dialog-footer-edge,0_0_transparent),var(--elev-4-surface)] data-scrolled:[box-shadow:inset_0_1px_0_var(--hairline),var(--dialog-footer-edge,0_0_transparent),var(--elev-4-surface)]",
		"px-[var(--dialog-pad,0px)] pt-3 pb-[max(var(--dialog-pad,0px),env(safe-area-inset-bottom))]",
		"transition-[box-shadow] duration-(--dur-fast) ease-out",
		// With the iOS keyboard open the bottom inset belongs to the keyboard.
		"in-data-keyboard:pb-(--dialog-pad)",
		"sm:flex-row sm:flex-wrap-reverse sm:justify-end",
		"max-sm:[&>[data-button-size]]:w-full",
		// The footer sets its buttons' width (stacked full width, or a row of
		// real bases), so an overlong word may break inside a button.
		BUTTON_FIT_CONTAINER,
		DOCKED_CANCEL,
		// Equal halves from one real basis, never basis-0: the row wraps
		// when two halves no longer fit, instead of shredding the labels.
		equal && "sm:[&>*]:flex-[1_1_10rem]",
		className
	)}
	{...restProps}
>
	{@render children?.()}
	{#if showCloseButton}
		<DialogPrimitive.Close>
			{#snippet child({ props })}
				<Button variant="secondary" size="cta" {...props}>{t.close}</Button>
			{/snippet}
		</DialogPrimitive.Close>
	{/if}
</div>

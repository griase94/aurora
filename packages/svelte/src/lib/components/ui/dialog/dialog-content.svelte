<script lang="ts" module>
	/** Dialog widths: 400, 520 (default) and 640px; always 1rem clear of the edges. */
	export type DialogSize = "sm" | "md" | "lg";
	const SIZE: Record<DialogSize, string> = {
		sm: "sm:max-w-[25rem]",
		md: "sm:max-w-[32.5rem]",
		lg: "sm:max-w-[40rem]",
	};
	/** The same widths at every viewport, for `placement="top"` (it never docks). */
	const SIZE_FLOATING: Record<DialogSize, string> = {
		sm: "max-w-[25rem]",
		md: "max-w-[32.5rem]",
		lg: "max-w-[40rem]",
	};
	/**
	 * `center` (default): centred from `sm`, docked to the bottom edge below it.
	 * `top`: a command palette or a search. It floats at every width, 1rem
	 * clear of the sides, hangs from 12vh (never closer than 1rem to the top),
	 * hugs its content and is never taller than the visible part: the field
	 * stays where the eye and an open phone keyboard leave room for it.
	 */
	export type DialogPlacement = "center" | "top";
</script>

<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import DialogPortal from "./dialog-portal.svelte";
	import type { Snippet } from "svelte";
	import * as Dialog from "./index.js";
	import { cn, type WithoutChildrenOrChild } from "../../../utils.js";
	import type { ComponentProps } from "svelte";
	import type { Attachment } from "svelte/attachments";
	import { aboveKeyboard } from "../sticky-action-bar/edges.js";
	import { openAtTop } from "../overlay-motion/open-at-top.js";
	import { CloseButton, CLOSE_PLACEMENT } from "../close-button/index.js";
	import {
		overlayMotion,
		warnOverlayMotionProp,
		OVERLAY_RADIUS_DOCKED,
		type OverlayMotion,
	} from "../overlay-motion/index.js";

	let {
		ref = $bindable(null),
		class: className,
		portalProps,
		children,
		size = "md",
		placement = "center",
		showCloseButton = true,
		dismissible = true,
		motion,
		onEscapeKeydown,
		onInteractOutside,
		onOpenAutoFocus,
		...restProps
	}: WithoutChildrenOrChild<DialogPrimitive.ContentProps> & {
		portalProps?: WithoutChildrenOrChild<ComponentProps<typeof DialogPortal>>;
		children: Snippet;
		/** sm 400 · md 520 (default) · lg 640, from `sm` up; below `sm` the dialog docks full width. */
		size?: DialogSize;
		/** `center` (default) or `top` (a command palette: floats at every width, hangs from 12vh). */
		placement?: DialogPlacement;
		/** Shows the close X in the corner (default `true`). */
		showCloseButton?: boolean;
		/**
		 * `false` while a request is in flight: Esc and the scrim do nothing and
		 * the close X is disabled, so the dialog cannot vanish under its own
		 * spinner. The caller disables its own Abbrechen the same way.
		 */
		dismissible?: boolean;
		/** @deprecated No-op: every dialog arrives on the spring (dev warning). */
		motion?: OverlayMotion;
	} = $props();

	$effect(() => warnOverlayMotionProp("Dialog.Content", motion));

	// Docked (below `sm`), the dialog rides on the iOS keyboard instead of
	// hiding its footer behind it. Centred (an iPad with its docked keyboard),
	// it moves to sit 1rem above the keyboard and shrinks into the visible part.
	const keyboardEdge: Attachment<HTMLElement> = (node) => aboveKeyboard(node).destroy;

	// Where the surface sits. One string per placement, so a caller never
	// overrides `top-*`, `translate-*` or `max-w-*` to move a dialog.
	const PLACED_CENTER = cn(
		// Docked, a 24px bleed of the surface's ground below its edge (a
		// shadow, so it adds nothing to the scroll area): the spring's 1 %
		// past rest never uncovers the screen edge (BottomSheet's rule).
		"max-sm:shadow-[var(--elev-4),0_1.5rem_0_var(--popover)]",
		// Below `sm` the dialog docks to the bottom edge as a sheet: full width,
		// top corners only, clear of the home indicator, and it scrolls inside
		// once it would reach the top (3rem of page stays visible above it).
		"inset-x-0 bottom-0 max-h-[calc(var(--vv-h,100dvh)-3rem)] overflow-y-auto overscroll-contain pb-[max(var(--dialog-pad),env(safe-area-inset-bottom))]",
		// With the iOS keyboard open the docked dialog rides on it (aboveKeyboard).
		// The cap is a variant of its own, so a caller's `max-h-[90vh]` (which
		// tailwind-merge lets replace the base cap) never lifts the header
		// above the visible part. The keyboard padding is for a dialog
		// without a footer only: a footer owns the bottom padding and adds
		// its own under the keyboard (`not-has-`, so the two never stack).
		"max-sm:data-keyboard:bottom-(--kb-inset) max-sm:data-keyboard:not-has-[[data-slot=dialog-footer]]:pb-(--dialog-pad) max-sm:data-keyboard:max-h-[calc(var(--vv-h)-3rem)]",
		// Centred (an iPad with its docked keyboard): 1rem above the keyboard,
		// never taller than the visible part.
		"sm:data-keyboard:top-auto sm:data-keyboard:bottom-[calc(var(--kb-inset)+1rem)] sm:data-keyboard:translate-y-0 sm:data-keyboard:max-h-[calc(var(--vv-h)-2rem)]",
		OVERLAY_RADIUS_DOCKED,
		// From `sm`: centred, a size, every corner.
		"sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-[calc(100%-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:max-h-[calc(100dvh-4rem)] sm:rounded-(--overlay-radius)"
	);
	const PLACED_TOP = cn(
		// Centred by auto margins, not a translate: the overlay's zoom never
		// fights a centring transform, and the box hugs its content.
		"inset-x-0 mx-auto w-[calc(100%-2rem)] top-[max(1rem,12vh)] bottom-auto rounded-(--overlay-radius)",
		// Never taller than the visible part below it (an open phone keyboard
		// shrinks --vv-h); a long list scrolls inside.
		"max-h-[calc(var(--vv-h,100dvh)-max(1rem,12vh)-1rem)] overflow-y-auto overscroll-contain"
	);
</script>

<DialogPortal {...portalProps}>
	<Dialog.Overlay />
	<DialogPrimitive.Content
		bind:ref
		{@attach keyboardEdge}
		data-slot="dialog-content"
		data-size={size}
		data-placement={placement}
		data-has-close={showCloseButton ? "" : undefined}
		onEscapeKeydown={(e) => {
			if (!dismissible) e.preventDefault();
			onEscapeKeydown?.(e);
		}}
		onOpenAutoFocus={(e) => {
			onOpenAutoFocus?.(e);
			openAtTop(ref ?? (e.currentTarget as HTMLElement | null));
		}}
		onInteractOutside={(e) => {
			if (!dismissible) e.preventDefault();
			onInteractOutside?.(e);
		}}
		class={cn(
			overlayMotion({ travel: placement === "top" ? "zoom" : "dock" }),
			// One column pinned to the container: a grid item's `min-width: auto`
			// would let the widest child (a long confirm label) set the track and
			// paint through the rounded edge.
			"bg-popover text-popover-foreground fixed z-50 grid grid-cols-[minmax(0,1fr)] content-start gap-4 text-sm",
			// --elev-4 draws the hairline edge (the footer repeats it where it
			// covers it). The transparent outline is the edge forced colours
			// paints, where every shadow is dropped: outside the box (offset 0),
			// where the sticky footer's ground cannot cover it, and important,
			// because an alertdialog's inline `outline: none` (bits-ui) would
			// remove it.
			"shadow-elev-4 outline! outline-transparent! outline-offset-0!",
			// The edge a footer repeats where it covers this surface's own.
			"[--dialog-footer-edge:inset_1px_0_0_var(--hairline),inset_-1px_0_0_var(--hairline),inset_0_-1px_0_var(--hairline)]",
			// The padding, as a variable the footer reads to reach the edges:
			// 20px docked, 24px (= --card-pad) from `sm`.
			"[--dialog-pad:1.25rem] sm:[--dialog-pad:1.5rem] p-(--dialog-pad)",
			// A footer owns the bottom padding, so it can stick to the very edge:
			// anywhere inside, a footer in a <form> included.
			"has-[[data-slot=dialog-footer]]:pb-0",
			// The close X rides in a zero-height sticky anchor that shares the
			// first row with the first child, so it stays in the corner while a
			// tall body scrolls and adds no row (see the anchor below).
			"[&.grid>:first-child]:row-start-1 [&.grid>:first-child]:col-start-1",
			// A `display: contents` form as the first child hands its own first
			// child to the grid, so that one shares the anchor's row instead.
			"[&.grid>.contents:first-child>:first-child]:row-start-1 [&.grid>.contents:first-child>:first-child]:col-start-1",
			placement === "top" ? PLACED_TOP : [PLACED_CENTER, SIZE[size]],
			placement === "top" && SIZE_FLOATING[size],
			className
		)}
		{...restProps}
	>
		{@render children?.()}
		{#if showCloseButton}
			<!-- Last in the DOM (the X is the last tab stop), first in the
			     layout. In the default grid the anchor is sticky: it spans the
			     padding box at the top edge (negative margins, top = -padding),
			     so CLOSE_PLACEMENT measures from the same corner as before and
			     the X never scrolls out of a tall docked dialog. A caller that
			     turns the content into a flex column scrolls inside it, so
			     there the anchor stays absolute. -->
			<div
				data-slot="dialog-close-anchor"
				class="pointer-events-none absolute inset-x-0 top-0 z-20 h-0 [.grid>&]:sticky [.grid>&]:inset-x-auto [.grid>&]:top-[calc(-1*var(--dialog-pad,0px))] [.grid>&]:col-start-1 [.grid>&]:row-start-1 [.grid>&]:-mx-(--dialog-pad) [.grid>&]:-mt-(--dialog-pad) [.grid>&]:self-start"
			>
				<DialogPrimitive.Close data-slot="dialog-close" disabled={!dismissible}>
					{#snippet child({ props })}
						<CloseButton class="pointer-events-auto {CLOSE_PLACEMENT}" {...props} data-overlay-close="dialog" />
					{/snippet}
				</DialogPrimitive.Close>
			</div>
		{/if}
	</DialogPrimitive.Content>
</DialogPortal>

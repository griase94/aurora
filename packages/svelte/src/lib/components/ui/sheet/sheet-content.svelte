<script lang="ts" module>
	export type Side = "top" | "right" | "bottom" | "left";
</script>

<script lang="ts">
	import { Dialog as SheetPrimitive } from "bits-ui";
	import type { Snippet } from "svelte";
	import SheetPortal from "./sheet-portal.svelte";
	import SheetOverlay from "./sheet-overlay.svelte";
	import { CloseButton, CLOSE_PLACEMENT } from "../close-button/index.js";
	import { cn, type WithoutChildrenOrChild } from "../../../utils.js";
	import {
		overlayMotion,
		warnOverlayMotionProp,
		type OverlayMotion,
	} from "../overlay-motion/index.js";
	import type { ComponentProps } from "svelte";
	import type { Attachment } from "svelte/attachments";
	import { aboveKeyboard } from "../sticky-action-bar/edges.js";
	import { openAtTop } from "../overlay-motion/open-at-top.js";

	let {
		ref = $bindable(null),
		class: className,
		side = "right",
		motion,
		showCloseButton = true,
		portalProps,
		children,
		onOpenAutoFocus,
		...restProps
	}: WithoutChildrenOrChild<SheetPrimitive.ContentProps> & {
		portalProps?: WithoutChildrenOrChild<ComponentProps<typeof SheetPortal>>;
		/** The edge the sheet slides in from: `right` or `left` for a detail or filters beside the page, `bottom` for a phone panel, `top` for a banner-like panel. */
		side?: Side;
		/** @deprecated No-op: every sheet arrives on the spring (dev warning). */
		motion?: OverlayMotion;
		/** Shows the close X in the corner (default `true`). */
		showCloseButton?: boolean;
		children: Snippet;
	} = $props();

	$effect(() => warnOverlayMotionProp("Sheet.Content", motion));

	// A bottom sheet (BottomSheet included) rides on the iOS keyboard instead
	// of hiding its footer behind it.
	const keyboardEdge: Attachment<HTMLElement> = (node) => aboveKeyboard(node).destroy;
</script>

<SheetPortal {...portalProps}>
	<SheetOverlay />
	<SheetPrimitive.Content
		bind:ref
		onOpenAutoFocus={(e) => {
			onOpenAutoFocus?.(e);
			openAtTop(ref ?? (e.currentTarget as HTMLElement | null));
		}}
		{@attach keyboardEdge}
		data-slot="sheet-content"
		data-side={side}
		data-has-close={showCloseButton ? "" : undefined}
		class={cn(
			overlayMotion({ travel: side }),
			// --elev-4 like every modal surface; the edge that faces the page is
			// rounded by the overlay corner, the screen edge
			// stays square.
			// --elev-4 draws the hairline edge (a sticky footer repeats it); the
			// transparent outline is the edge forced colours paints, outside
			// the box so the sticky footer's ground cannot cover it.
			"bg-popover text-popover-foreground fixed z-50 flex flex-col gap-4 text-sm",
			"shadow-elev-4 outline! outline-transparent! outline-offset-0!",
			// The edge a footer repeats where it covers this surface's own.
			"[--sheet-footer-edge:inset_1px_0_0_var(--hairline),inset_-1px_0_0_var(--hairline),inset_0_-1px_0_var(--hairline)]",
			"data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:rounded-t-(--overlay-radius-docked)",
			"data-[side=bottom]:data-keyboard:bottom-(--kb-inset) data-[side=bottom]:data-keyboard:max-h-[calc(var(--vv-h)-3rem)]",
			// A 24px bleed of the ground below the bottom edge (a shadow, so it
			// never scrolls): the spring's 1 % past rest never uncovers the screen.
			"data-[side=bottom]:shadow-[var(--elev-4),0_1.5rem_0_var(--popover)]",
			// From md a bottom or top sheet is a centred column of the large
			// dialog's width, never a 1440px strip with a 1440px button.
			"data-[side=bottom]:md:mx-auto data-[side=bottom]:md:max-w-[40rem] data-[side=top]:md:mx-auto data-[side=top]:md:max-w-[40rem]",
			"data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:rounded-b-(--overlay-radius)",
			"data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:sm:max-w-sm data-[side=left]:rounded-r-(--overlay-radius)",
			"data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-3/4 data-[side=right]:sm:max-w-sm data-[side=right]:rounded-l-(--overlay-radius)",
			className
		)}
		{...restProps}
	>
		{@render children?.()}
		{#if showCloseButton}
			<SheetPrimitive.Close data-slot="sheet-close">
				{#snippet child({ props })}
					<CloseButton class={CLOSE_PLACEMENT} {...props} data-overlay-close="sheet" />
				{/snippet}
			</SheetPrimitive.Close>
		{/if}
	</SheetPrimitive.Content>
</SheetPortal>

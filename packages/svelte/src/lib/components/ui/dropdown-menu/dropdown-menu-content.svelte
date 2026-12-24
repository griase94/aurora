<script lang="ts">
	import { cn, type WithoutChildrenOrChild } from "../../../utils.js";
	import { OVERLAY_ANCHORED } from "../overlay-motion/index.js";
	import { moreAbove, moreBelow } from "../overlay/more-below.js";
	import { watchContent } from "../overlay/watch-content.js";
	import { createFocusOnce } from "../overlay/focus-once.js";
	import DropdownMenuPortal from "./dropdown-menu-portal.svelte";
	import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
	import type { ComponentProps } from "svelte";
	import { getMenuContext } from "./context.js";

	const uid = $props.id();
	let {
		ref = $bindable(null),
		id = `${uid}-menu`,
		sideOffset = 4,
		collisionPadding = 8,
		align = "start",
		portalProps,
		class: className,
		onOpenAutoFocus,
		onCloseAutoFocus,
		...restProps
	}: DropdownMenuPrimitive.ContentProps & {
		portalProps?: WithoutChildrenOrChild<ComponentProps<typeof DropdownMenuPortal>>;
	} = $props();

	const menu = getMenuContext();

	/** Says which edges the rows go on under, in a window too low for all; dropdown-menu.css fades them there. */
	const goesOn = (el: HTMLElement) => {
		const update = () => {
			moreAbove(el);
			moreBelow(el);
		};
		update();
		el.addEventListener("scroll", update, { passive: true });
		const unwatch = watchContent(el, update);
		return () => {
			el.removeEventListener("scroll", update);
			unwatch();
		};
	};
	const once = createFocusOnce(() => !!menu?.open, () => ref);

	/**
	 * bits-ui (2.18) looks its menu up by `id` and does not render that id: a
	 * letter moved to no row, and the trigger's `aria-controls` led nowhere.
	 */
	const named = (menu: Element) => {
		menu.id = id;
	};
</script>

<DropdownMenuPortal {...portalProps}>
	<DropdownMenuPrimitive.Content
		bind:ref
		{id}
		data-slot="dropdown-menu-content"
		{sideOffset}
		{collisionPadding}
		{align}
		dir={menu?.dir}
		onOpenAutoFocus={(e) => void (once.hadIt(e) || onOpenAutoFocus?.(e))}
		onCloseAutoFocus={(e) => void (once.stays(e) || onCloseAutoFocus?.(e))}
		class={cn(
			// Fades and scales out of its trigger on --elev-3. Items take the
			// nested radius: the surface corner minus this 4px inset.
			OVERLAY_ANCHORED,
			// As wide as its longest item, at least 10rem and the trigger's width,
			// at most 20rem and never wider than the screen minus its gutters.
			// The transparent outline is the edge forced colours paints (the
			// shadow is dropped there); a border would put the shadow's hairline
			// 1px inside the edge. The inset counts that hairline.
			"origin-(--bits-dropdown-menu-content-transform-origin) bg-popover text-popover-foreground z-50 w-max min-w-[max(10rem,var(--bits-dropdown-menu-anchor-width))] max-w-[min(20rem,calc(100vw-2rem))] max-h-(--bits-dropdown-menu-content-available-height) overflow-x-hidden overflow-y-auto rounded-surface p-[calc(0.25rem+1px)] shadow-elev-3 outline! outline-transparent! outline-offset-0! data-closed:overflow-hidden [--nest-outer:var(--radius-surface)] [--nest-pad:calc(0.25rem+1px)]",
			className
		)}
		{...restProps}
		{@attach goesOn}
		{@attach named}
	/>
</DropdownMenuPortal>

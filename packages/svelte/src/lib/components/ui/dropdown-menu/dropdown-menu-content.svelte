<script lang="ts" module>
	/**
	 * The form the menu takes: `anchored` beside its trigger, `sheet` as a
	 * bottom sheet, `auto` as a sheet under a finger on a small screen and
	 * beside its trigger everywhere else.
	 */
	export type DropdownMenuPresentation = "auto" | "anchored" | "sheet";
</script>

<script lang="ts">
	import { DEV } from "esm-env";
	import { tick, untrack } from "svelte";
	import { cn, type WithoutChildrenOrChild } from "../../../utils.js";
	import { OVERLAY_ANCHORED } from "../overlay-motion/index.js";
	import { useDensity } from "../density/index.js";
	import { warnOnce } from "../dialog/context.js";
	import { watchArrival } from "../overlay/arrival.svelte.js";
	import { createFocusOnce } from "../overlay/focus-once.js";
	import { nameMenuButton } from "../overlay/menu-row.js";
	import { moreAbove, moreBelow } from "../overlay/more-below.js";
	import { overlayPresentation } from "../overlay/presentation.svelte.js";
	import { watchContent } from "../overlay/watch-content.js";
	import DropdownMenuPortal from "./dropdown-menu-portal.svelte";
	import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
	import type { ComponentProps } from "svelte";
	import { getMenuContext } from "./context.js";
	import { nameOf } from "./name.js";
	import { loadMenuSheet, menuSheet } from "./sheet-surface.svelte.js";

	const uid = $props.id();
	let {
		ref = $bindable(null),
		id = `${uid}-menu`,
		presentation = "anchored",
		sideOffset = 4,
		collisionPadding = 8,
		align = "start",
		portalProps,
		class: className,
		onOpenAutoFocus,
		onCloseAutoFocus,
		child,
		children,
		"aria-label": ariaLabel,
		"aria-labelledby": ariaLabelledby,
		...restProps
	}: DropdownMenuPrimitive.ContentProps & {
		/**
		 * `anchored` (default) stands beside the trigger, `sheet` comes from the
		 * bottom edge, titled with the menu's name; `auto` is the sheet under a
		 * finger on a small screen. For a menu of more than six rows, or with
		 * second lines. Read at each opening.
		 */
		presentation?: DropdownMenuPresentation;
		portalProps?: WithoutChildrenOrChild<ComponentProps<typeof DropdownMenuPortal>>;
	} = $props();

	const menu = getMenuContext();
	const dens = useDensity();
	const pres = overlayPresentation(() => menu?.trigger);

	const wanted = $derived<"anchored" | "sheet">(
		!menu || child
			? "anchored"
			: presentation === "auto"
				? pres.sheet && dens.current !== "kiosk"
					? "sheet"
					: "anchored"
				: presentation,
	);
	let failed = $state(false);
	// Loaded ahead of the first tap; after a failure asked for again at each opening.
	$effect(() => {
		if (wanted !== "sheet" || (!menu?.open && untrack(() => failed))) return;
		void loadMenuSheet().then((ok) => (failed = !ok));
	});
	const Sheet = $derived(menuSheet.current);
	/** `pending`: the sheet's code is on its way. */
	const form = $derived(wanted === "anchored" || failed ? "anchored" : Sheet ? "sheet" : "pending");
	/** The form of the latest opening: a menu does not change under the finger, nor on its way out. */
	let opened = $state<"anchored" | "sheet">();
	/** Until it has opened once, a menu that wants a sheet keeps nothing ready beside its trigger. */
	const shown = $derived(opened ?? (wanted === "anchored" ? "anchored" : Sheet ? "sheet" : "pending"));
	let phase: "closed" | "waiting" | "open" = "closed";
	$effect.pre(() => {
		if (!menu?.open) {
			// Nothing was shown, so nothing else says that it has left.
			if (phase === "waiting") void tick().then(() => menu?.complete(false));
			phase = "closed";
		} else if (phase !== "open") {
			phase = form === "pending" ? "waiting" : "open";
			opened = form === "pending" ? undefined : form;
		}
	});
	// In either form: a dialog that a row opens comes back to the button.
	$effect(() => {
		if (ref) nameMenuButton(ref, () => menu?.trigger ?? null);
	});
	watchArrival(() => ref, () => !!menu?.open && shown === "anchored", () => menu?.complete(true));
	$effect.pre(() => {
		if (menu) menu.sheet = shown === "sheet";
	});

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

	/**
	 * bits-ui (2.18) looks its menu up by `id` and does not render that id: a
	 * letter moved to no row, and the trigger's `aria-controls` led nowhere.
	 */
	const named = (menu: Element) => {
		menu.id = id;
	};

	const once = createFocusOnce(() => !!menu?.open, () => ref);

	/** The menu's name: its own, else its trigger's, read again at each opening. */
	const name = $derived.by(() => {
		void menu?.open;
		return nameOf(ariaLabel, ariaLabelledby, menu?.trigger);
	});
	/** `portalProps` in the Sheet's words; without them the Sheet finds its own place. */
	const portal = $derived.by(() => {
		const to = portalProps?.to;
		if (portalProps?.disabled) return null;
		return typeof to === "string" ? (document.querySelector<HTMLElement>(to) ?? undefined) : (to as HTMLElement | undefined);
	});

	if (DEV) {
		$effect(() => {
			if (child && presentation !== "anchored")
				warnOnce("Aurora: a DropdownMenu.Content with `child` draws its own surface: `presentation` does nothing there.");
			if (menu?.open && shown === "sheet" && !name)
				warnOnce("Aurora: a DropdownMenu in a sheet has no title: give its Trigger a name, or the Content an `aria-label`.");
		});
	}
</script>

{#if shown === "sheet" && Sheet}
	<Sheet
		bind:ref
		{id}
		data-slot="dropdown-menu-content"
		{name}
		{portal}
		{onOpenAutoFocus}
		{onCloseAutoFocus}
		class={className}
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledby}
		{children}
		{...restProps}
	/>
{:else if shown === "anchored"}
	<DropdownMenuPortal {...portalProps}>
		<DropdownMenuPrimitive.Content
			bind:ref
			{id}
			data-slot="dropdown-menu-content"
			data-aurora-plane="overlay"
			{sideOffset}
			{collisionPadding}
			{align}
			dir={menu?.dir}
			onOpenAutoFocus={(e) => void (once.hadIt(e) || onOpenAutoFocus?.(e))}
			onCloseAutoFocus={(e) => void (once.stays(e) || onCloseAutoFocus?.(e))}
			aria-label={ariaLabel}
			aria-labelledby={ariaLabelledby ?? (ariaLabel ? undefined : menu?.trigger?.id || undefined)}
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
			{child}
			{children}
			{...restProps}
			{@attach goesOn}
			{@attach named}
		/>
	</DropdownMenuPortal>
{/if}

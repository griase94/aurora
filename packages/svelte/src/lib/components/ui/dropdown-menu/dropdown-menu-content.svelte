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
	import { untrack } from "svelte";
	import { cn, type WithoutChildrenOrChild } from "../../../utils.js";
	import { OVERLAY_ANCHORED } from "../overlay-motion/index.js";
	import { useDensity } from "../density/index.js";
	import { warnOnce } from "../dialog/context.js";
	import { overlayPresentation } from "../overlay/presentation.svelte.js";
	import DropdownMenuPortal from "./dropdown-menu-portal.svelte";
	import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
	import type { ComponentProps } from "svelte";
	import { getMenuContext } from "./context.js";
	import { nameOf } from "./name.js";
	import { loadMenuSheet, menuSheet } from "./sheet-surface.svelte.js";

	let {
		ref = $bindable(null),
		presentation = "anchored",
		sideOffset = 4,
		align = "start",
		portalProps,
		class: className,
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
	const form = $derived(wanted === "anchored" || failed ? "anchored" : menuSheet.current ? "sheet" : "pending");
	/** The form it opened in: a menu that is open does not change under the finger. */
	let opened = $state<"anchored" | "sheet">();
	$effect.pre(() => {
		if (!menu?.open) opened = undefined;
		else if (form !== "pending" && untrack(() => !opened)) opened = form;
	});
	const shown = $derived(opened ?? form);
	$effect.pre(() => {
		if (menu) menu.sheet = shown === "sheet";
	});
	const Sheet = $derived(menuSheet.current);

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
		data-slot="dropdown-menu-content"
		{name}
		{portal}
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
			data-slot="dropdown-menu-content"
			{sideOffset}
			{align}
			dir={menu?.dir}
			aria-label={ariaLabel}
			aria-labelledby={ariaLabelledby ?? (ariaLabel ? undefined : menu?.trigger?.id || undefined)}
			class={cn(
				// Fades and scales out of its trigger on --elev-3. Items take the
				// nested radius: the surface corner minus this 4px inset.
				OVERLAY_ANCHORED,
				// As wide as its longest item, at least 10rem and the trigger's width,
				// at most 20rem and never wider than the screen minus its gutters.
				// The transparent border is the edge forced colours paints (the
				// shadow is dropped there); the nested inset counts it.
				"origin-(--bits-dropdown-menu-content-transform-origin) bg-popover text-popover-foreground z-50 w-max min-w-[max(10rem,var(--bits-dropdown-menu-anchor-width))] max-w-[min(20rem,calc(100vw-2rem))] max-h-(--bits-dropdown-menu-content-available-height) overflow-x-hidden overflow-y-auto rounded-surface border border-transparent p-1 shadow-elev-3 focus-visible:outline-hidden data-closed:overflow-hidden [--nest-outer:var(--radius-surface)] [--nest-pad:calc(0.25rem+1px)]",
				className
			)}
			{child}
			{children}
			{...restProps}
		/>
	</DropdownMenuPortal>
{/if}

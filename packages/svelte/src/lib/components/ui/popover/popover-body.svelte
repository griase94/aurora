<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	/**
	 * The scroll region. With a Body, the header and footer stay pinned and
	 * only the body scrolls, anchored and in the sheet.
	 */
	export type PopoverBodyProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLDivElement>;
</script>

<!--
@component
The popover's one scroll region: it takes the room the header and footer
leave of the height available beside the anchor. When it overflows and holds
nothing focusable, it takes focus itself, so a keyboard can scroll it.
-->
<script lang="ts">
	import { cn } from "../../../utils.js";
	import { tabbables } from "../_shared/focus-exit.js";
	import { countPart } from "./parts.svelte.js";
	import { getPopoverSheetParts, getPopoverSurface } from "./context.js";

	let { ref = $bindable(null), class: className, children, ...restProps }: PopoverBodyProps = $props();

	const Sheet = getPopoverSheetParts();
	const surface = getPopoverSurface();
	countPart("body");
	let focusRegion = $state(false);
	let titleId = $state<string | undefined>(undefined);

	$effect(() => {
		const el = ref;
		if (!el || Sheet) return;
		const update = () => {
			const rest = el.scrollHeight - el.clientHeight;
			surface?.scrolled(el.scrollTop > 0, el.scrollTop < rest - 1);
			focusRegion = rest > 1 && tabbables(el).length === 0;
			titleId = el.closest("[data-popover-content]")?.getAttribute("aria-labelledby") ?? undefined;
		};
		update();
		el.addEventListener("scroll", update, { passive: true });
		// The box changes when the anchor's room does; a child changes when its
		// content does.
		const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
		ro?.observe(el);
		for (const child of el.children) ro?.observe(child);
		return () => {
			el.removeEventListener("scroll", update);
			ro?.disconnect();
		};
	});
</script>

<!-- Docked it is the Sheet's own part, `data-slot="sheet-body"` included: the
     Sheet's layout is keyed on that name. -->
{#if !Sheet}
	<!-- axe scrollable-region-focusable: a region that overflows with nothing
	     focusable takes focus itself. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div
		bind:this={ref}
		data-slot="popover-body"
		data-scroll-region=""
		tabindex={focusRegion ? 0 : undefined}
		role={focusRegion ? "region" : undefined}
		aria-labelledby={focusRegion ? titleId : undefined}
		class={cn(
			"flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain focus-visible:focus-ring-inset",
			className
		)}
		{...restProps}
	>
		{@render children?.()}
	</div>
{:else}
	<Sheet.Body bind:ref class={className} {...restProps}>{@render children?.()}</Sheet.Body>
{/if}

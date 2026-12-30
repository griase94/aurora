<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	/**
	 * The scroll region. With a Body, the header and footer stay pinned and
	 * only the body scrolls; without one, the whole content scrolls.
	 */
	export type SheetBodyProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLDivElement>;
</script>

<!--
@component
The sheet's one scroll region, on the sheet's inline padding, its groups
16px apart, as in a Dialog. When it overflows and holds nothing focusable, it
takes focus itself (a named region), so a keyboard can scroll it.
-->
<script lang="ts">
	import { cn } from "../../../utils.js";
	import { getDialogContext } from "../dialog/context.js";
	import { moreAbove, moreBelow } from "../overlay/more-below.js";
	import { watchContent } from "../overlay/watch-content.js";

	let { ref = $bindable(null), class: className, children, ...restProps }: SheetBodyProps = $props();

	const ctx = getDialogContext();
	let focusRegion = $state(false);
	let titleId = $state<string | undefined>(undefined);

	$effect.pre(() => {
		if (!ctx || !ref) return;
		ctx.body = ref;
		return () => {
			if (ctx.body === ref) ctx.body = null;
		};
	});

	// The header learns that content runs under it, and the body how much
	// lies beyond each of its edges (overlay.css fades it there); it
	// becomes a focusable region while it overflows with nothing to focus.
	$effect(() => {
		const el = ref;
		if (!el) return;
		const update = () => {
			const header = ctx?.header;
			if (header) header.toggleAttribute("data-scrolled", el.scrollTop > 0);
			moreBelow(el);
			moreAbove(el);
			const overflows = el.scrollHeight > el.clientHeight + 1;
			const focusable = el.querySelector(
				'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]',
			);
			focusRegion = overflows && !focusable;
			titleId = el.closest('[data-slot="sheet-content"]')?.querySelector('[data-slot="sheet-title"]')?.id || undefined;
		};
		update();
		el.addEventListener("scroll", update, { passive: true });
		const unwatch = watchContent(el, update);
		return () => {
			el.removeEventListener("scroll", update);
			unwatch();
		};
	});
</script>

<!-- A region that overflows with nothing focusable takes focus itself, so a
     keyboard can scroll it (axe scrollable-region-focusable). -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	bind:this={ref}
	data-slot="sheet-body"
	data-scroll-region=""
	tabindex={focusRegion ? 0 : undefined}
	role={focusRegion ? "region" : undefined}
	aria-labelledby={focusRegion ? titleId : undefined}
	class={cn(
		"sheet-body isolate flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain scroll-pt-8 scroll-pb-16",
		// Short window: the whole surface scrolls as one, the Body with it; it
		// still fills a tall side sheet, so the footer stands at the end.
		"in-[[data-slot=sheet-content][data-short]]:flex-[1_0_auto] in-[[data-slot=sheet-content][data-short]]:min-h-auto in-[[data-slot=sheet-content][data-short]]:overflow-visible",
		className
	)}
	{...restProps}
>
	{@render children?.()}
</div>

<script lang="ts">
	import { cn, type WithElementRef } from "../../../utils.js";
	import type { HTMLAttributes } from "svelte/elements";
	import { scrollEdge } from "../sticky-action-bar/edges.js";
	import { DOCKED_CANCEL } from "../dialog/dialog-footer.svelte";
	import { BUTTON_FIT_CONTAINER } from "../button/index.js";

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> = $props();
</script>

<!-- The Dialog footer's grammar: the actions in reading order (Zurücksetzen
     first, the act last). Phone: stacked full width, the act at the bottom,
     nearest the thumb. From `sm`: one row, right-aligned, the act on the
     right; labels that no longer fit wrap the act onto its own line above.
     It sticks to the sheet's bottom edge while the body scrolls, on the
     sheet's own ground, and draws its hairline only while content continues
     under it. -->
<div
	bind:this={ref}
	data-slot="sheet-footer"
	use:scrollEdge
	class={cn(
		// No border: the scroll hairline is an inset shadow layer, transparent
		// at rest; the footer repeats the sheet's hairline edge it covers
		// (--sheet-footer-edge, set by Sheet.Content) and
		// the rounded corner on the side that faces the page (Dialog footer's
		// rule).
		"sticky bottom-0 z-10 mt-auto flex flex-col gap-2 bg-popover",
		"in-data-[side=right]:rounded-bl-(--overlay-radius) in-data-[side=left]:rounded-br-(--overlay-radius) in-data-[side=top]:rounded-b-(--overlay-radius)",
		"[box-shadow:inset_0_1px_0_transparent,var(--sheet-footer-edge,0_0_transparent),var(--elev-4-surface)] data-scrolled:[box-shadow:inset_0_1px_0_var(--hairline),var(--sheet-footer-edge,0_0_transparent),var(--elev-4-surface)]",
		"p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6",
		"transition-[box-shadow] duration-(--dur-fast) ease-out",
		"in-data-keyboard:pb-5",
		"sm:flex-row sm:flex-wrap-reverse sm:justify-end",
		"max-sm:[&>[data-button-size]]:w-full",
		BUTTON_FIT_CONTAINER,
		DOCKED_CANCEL,
		className
	)}
	{...restProps}
>
	{@render children?.()}
</div>

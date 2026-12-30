<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	import type { OverlayActions } from "../overlay/footer-looks.js";

	export type PopoverFooterProps = WithElementRef<HTMLAttributes<HTMLDivElement>, HTMLDivElement> & {
		/**
		 * How the actions stand in the sheet: `inline` side by side, broken where the words do not
		 * fit, or `stacked`, a line each. Default: the app's `overlayActions`, else `inline`.
		 */
		layout?: OverlayActions;
	};
</script>

<!--
@component
The actions in reading order: Cancel first, the act last. Anchored they
stand in one row at the inline end; where they do not fit, the act wraps
under the rest and they fill their lines. In the sheet they fill the row, 44px tall (`layout`).
-->
<script lang="ts">
	import { cn } from "../../../utils.js";
	import { BUTTON_FIT_ANY_SIZE } from "../button/fit-any-size.js";
	import { stackedActions } from "../overlay/stacked-actions.js";
	import { countPart } from "./parts.svelte.js";
	import { getPopoverSheetParts } from "./context.js";

	let { ref = $bindable(null), class: className, children, layout, ...restProps }: PopoverFooterProps = $props();

	const Sheet = getPopoverSheetParts();
	countPart("footer");
</script>

<!-- Docked it is the Sheet's own part, `data-slot="sheet-footer"` included: the
     Sheet's layout is keyed on that name. -->
{#if !Sheet}
	<div
		bind:this={ref}
		data-slot="popover-footer"
		class={cn("flex flex-wrap items-center justify-end gap-2", BUTTON_FIT_ANY_SIZE, className)}
		{@attach stackedActions}
		{...restProps}
	>
		{@render children?.()}
	</div>
{:else}
	<Sheet.Footer bind:ref {layout} class={cn(BUTTON_FIT_ANY_SIZE, className)} {...restProps}>{@render children?.()}</Sheet.Footer>
{/if}

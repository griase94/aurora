<script lang="ts" module>
	import type { SheetContentProps } from "../sheet/sheet-content.svelte";

	export type PopoverSheetProps = Omit<SheetContentProps, "side" | "size"> & {
		/** Open at once, without waiting a tick to arrive: it replaces an open anchored surface. */
		swapped: boolean;
	};
</script>

<!--
@component
The Popover's docked surface: the kit's bottom Sheet, driven by the
Popover's own `open`. Loaded on demand (sheet-surface.svelte.ts). Internal.
-->
<script lang="ts">
	import { onMount, untrack } from "svelte";
	import SheetRoot from "../sheet/sheet.svelte";
	import SheetContent from "../sheet/sheet-content.svelte";
	import Header from "../sheet/sheet-header.svelte";
	import Title from "../sheet/sheet-title.svelte";
	import Description from "../sheet/sheet-description.svelte";
	import Body from "../sheet/sheet-body.svelte";
	import Footer from "../sheet/sheet-footer.svelte";
	import Close from "../sheet/sheet-close.svelte";
	import { getPopoverContext, setPopoverSheetParts } from "./context.js";
	import SheetFocus from "./popover-sheet-focus.svelte";

	let { ref = $bindable(null), swapped, children, ...restProps }: PopoverSheetProps = $props();

	const ctx = getPopoverContext();
	setPopoverSheetParts({ Header, Title, Description, Body, Footer, Close });

	// Mounted while already open (its code arrived after the tap): open a
	// tick later, so it arrives and completes like any other opening.
	let ready = $state(untrack(() => swapped || !ctx.open));
	onMount(() => {
		ready = true;
	});
</script>

<SheetRoot
	bind:open={() => ctx.open && ready, (next) => ctx.setOpen(next)}
	onOpenChangeComplete={(next) => ctx.complete(next)}
>
	<SheetFocus />
	<SheetContent bind:ref side="bottom" {...restProps}>
		{@render children()}
	</SheetContent>
</SheetRoot>

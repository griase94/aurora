<script lang="ts" module>
	import type { DialogTriggerProps } from "../dialog/dialog-trigger.svelte";

	/** The button that opens the popover; `child` renders your own element. */
	export type PopoverTriggerProps = Omit<DialogTriggerProps, "ref"> & {
		/** The trigger's element: a button, or what `child` renders. */
		ref?: HTMLElement | null;
		/** A mouse resting on the trigger opens it too; default `false`. */
		openOnHover?: boolean;
		/** With `openOnHover`: the wait before it opens, in ms; default 700. */
		openDelay?: number;
		/** With `openOnHover`: the wait before it closes again, in ms; default 300. */
		closeDelay?: number;
	};
</script>

<!--
@component
The button that opens the popover. It carries `aria-haspopup="dialog"`,
`aria-expanded` and `aria-controls` for the anchored surface and the sheet
alike, and takes focus back when either closes.
-->
<script lang="ts">
	import { Popover as PopoverPrimitive } from "bits-ui";
	import { getPopoverContext } from "./context.js";
	import { popoverSurface } from "./load-surface.svelte.js";

	let {
		ref = $bindable(null),
		type = "button",
		openOnHover = false,
		...restProps
	}: PopoverTriggerProps = $props();

	const ctx = getPopoverContext();
	$effect.pre(() => {
		const el = ref;
		ctx.trigger = el;
		return () => {
			if (ctx.trigger === el) ctx.trigger = null;
		};
	});
</script>

<!-- bits-ui names the anchored content in `aria-controls`; while the sheet is
     open it has none to name, and the sheet's id given here stands. A mouse
     that rests here before the surface's code is there opens nothing: it may be
     gone when the code arrives. A press waits for it. -->
<PopoverPrimitive.Trigger
	bind:ref
	data-slot="popover-trigger"
	{type}
	aria-controls={ctx.sheetId}
	openOnHover={openOnHover && popoverSurface.current !== null}
	{...restProps as Omit<PopoverPrimitive.TriggerProps, "ref" | "type">}
/>

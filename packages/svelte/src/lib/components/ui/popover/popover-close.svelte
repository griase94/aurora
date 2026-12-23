<script lang="ts" module>
	import type { DialogTriggerProps } from "../dialog/dialog-trigger.svelte";

	/** A Close part carrying `data-dialog-cancel` reports `reason: "cancel"`; any other, `close-button`. */
	export type PopoverCloseProps = DialogTriggerProps;
</script>

<!--
@component
A button that closes the popover, anchored or docked. Mark the footer's
Cancel with `data-dialog-cancel`: it reports `cancel`.
-->
<script lang="ts">
	import { Popover as PopoverPrimitive } from "bits-ui";
	import { getPopoverSheetParts, getPopoverSurface } from "./context.js";

	let {
		ref = $bindable(null),
		type = "button",
		onclick,
		onkeydown,
		...restProps
	}: PopoverCloseProps = $props();

	const Sheet = getPopoverSheetParts();
	const surface = getPopoverSurface();
	const reason = $derived(
		restProps["data-dialog-cancel" as keyof typeof restProps] !== undefined ? "cancel" : "close-button",
	);
</script>

{#if Sheet}
	<Sheet.Close bind:ref data-slot="popover-close" {type} {onclick} {onkeydown} {...restProps} />
{:else}
	<PopoverPrimitive.Close
		bind:ref
		data-slot="popover-close"
		{type}
		{...restProps as Omit<PopoverPrimitive.CloseProps, "ref" | "type" | "onclick" | "onkeydown">}
		onclick={(e: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) => {
			onclick?.(e);
			if (!e.defaultPrevented) surface?.report(reason);
		}}
		onkeydown={(e: KeyboardEvent & { currentTarget: EventTarget & HTMLButtonElement }) => {
			onkeydown?.(e);
			if (!e.defaultPrevented && (e.key === "Enter" || e.key === " ")) surface?.report(reason);
		}}
	/>
{/if}

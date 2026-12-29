<script lang="ts" module>
	import type { DialogTriggerProps } from "../dialog/dialog-trigger.svelte";

	/** The button that opens the sheet; `child` renders your own element. */
	export type SheetTriggerProps = DialogTriggerProps;
</script>

<!--
@component
The button that opens the sheet. Focus returns to it when the sheet closes;
around a menu's row that has left, to the menu's button.
-->
<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { getDialogContext } from "../dialog/context.js";
	import { pressRow, refuseRow } from "../overlay/menu-row.js";

	let { ref = $bindable(null), type = "button", onclick, onkeydown, ...restProps }: SheetTriggerProps = $props();

	const ctx = getDialogContext();
	$effect(() => {
		if (!ctx) return;
		ctx.trigger = ref;
		return () => {
			if (ctx.trigger === ref) ctx.trigger = null;
		};
	});
</script>

<DialogPrimitive.Trigger
	bind:ref
	data-slot="sheet-trigger"
	{type}
	{...restProps as Omit<DialogPrimitive.TriggerProps, "ref" | "type" | "onclick" | "onkeydown">}
	onclick={(e: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) => {
		if (!refuseRow(e)) onclick?.(e);
	}}
	onkeydown={(e: KeyboardEvent & { currentTarget: EventTarget & HTMLButtonElement }) => {
		onkeydown?.(e);
		pressRow(e);
	}}
/>

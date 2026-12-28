<script lang="ts" module>
	import type { DialogTriggerProps } from "../dialog/dialog-trigger.svelte";

	/** The button that opens the sheet; `child` renders your own element. */
	export type SheetTriggerProps = DialogTriggerProps;
</script>

<!--
@component
The button that opens the sheet. Focus returns to it when the sheet closes;
around a menu's row, to the menu's button.
-->
<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { getDialogContext } from "../dialog/context.js";
	import { pressRow, wayBack } from "../dialog/menu-row.js";
	import { getMenuContext } from "../dropdown-menu/context.js";

	let { ref = $bindable(null), type = "button", onkeydown, ...restProps }: SheetTriggerProps = $props();

	const ctx = getDialogContext();
	const menu = getMenuContext();
	$effect(() => {
		if (!ctx) return;
		const back = wayBack(ref, menu?.trigger);
		ctx.trigger = back;
		return () => {
			if (ctx.trigger === back) ctx.trigger = null;
		};
	});
</script>

<DialogPrimitive.Trigger
	bind:ref
	data-slot="sheet-trigger"
	{type}
	{...restProps as Omit<DialogPrimitive.TriggerProps, "ref" | "type" | "onkeydown">}
	onkeydown={(e: KeyboardEvent & { currentTarget: EventTarget & HTMLButtonElement }) => {
		onkeydown?.(e);
		pressRow(e);
	}}
/>

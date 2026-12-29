<script lang="ts" module>
	import type { DialogTriggerProps } from "./dialog-trigger.svelte";

	/** A Close part carrying `data-dialog-cancel` reports `reason: "cancel"`; any other, `close-button`. */
	export type DialogCloseProps = DialogTriggerProps;
</script>

<!--
@component
A button that closes the dialog. Mark the footer's Cancel with
`data-dialog-cancel`: it reports `cancel`, and an alert dialog focuses it.
-->
<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { getDialogContext } from "./context.js";
	import { pressRow, refuseRow } from "../overlay/menu-row.js";

	let {
		ref = $bindable(null),
		type = "button",
		onclick,
		onkeydown,
		...restProps
	}: DialogCloseProps = $props();

	const ctx = getDialogContext();
	const reason = $derived(
		restProps["data-dialog-cancel" as keyof typeof restProps] !== undefined ? "cancel" : "close-button",
	);
</script>

<DialogPrimitive.Close
	bind:ref
	data-slot="dialog-close"
	{type}
	{...restProps as Omit<DialogPrimitive.CloseProps, "ref" | "type" | "onclick" | "onkeydown">}
	onclick={(e: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) => {
		if (refuseRow(e)) return;
		onclick?.(e);
		if (e.defaultPrevented || !ctx) return;
		if (!ctx.attempt(reason)) e.preventDefault();
	}}
	onkeydown={(e: KeyboardEvent & { currentTarget: EventTarget & HTMLButtonElement }) => {
		onkeydown?.(e);
		if (pressRow(e)) return;
		if (e.defaultPrevented || !ctx || (e.key !== "Enter" && e.key !== " ")) return;
		if (!ctx.attempt(reason)) e.preventDefault();
	}}
/>

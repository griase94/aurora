<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLButtonAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type DialogTriggerProps = WithElementRef<
		Omit<HTMLButtonAttributes, "children">,
		HTMLButtonElement
	> & {
		/** The trigger's label. */
		children?: Snippet;
		/** Render the trigger as your own element; spread `props` on it. */
		child?: Snippet<[{ props: Record<string, unknown> }]>;
	};
</script>

<!--
@component
The button that opens the dialog. Focus returns to it when the dialog closes;
around a menu's row that has left, to the menu's button.
-->
<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { getDialogContext } from "./context.js";
	import { pressRow, refuseRow } from "../overlay/menu-row.js";

	let { ref = $bindable(null), type = "button", onclick, onkeydown, ...restProps }: DialogTriggerProps = $props();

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
	data-slot="dialog-trigger"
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

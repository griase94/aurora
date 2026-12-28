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
around a menu's row, to the menu's button.
-->
<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { getMenuContext } from "../dropdown-menu/context.js";
	import { getDialogContext } from "./context.js";
	import { pressRow, wayBack } from "./menu-row.js";

	let { ref = $bindable(null), type = "button", onkeydown, ...restProps }: DialogTriggerProps = $props();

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
	data-slot="dialog-trigger"
	{type}
	{...restProps as Omit<DialogPrimitive.TriggerProps, "ref" | "type" | "onkeydown">}
	onkeydown={(e: KeyboardEvent & { currentTarget: EventTarget & HTMLButtonElement }) => {
		onkeydown?.(e);
		pressRow(e);
	}}
/>
